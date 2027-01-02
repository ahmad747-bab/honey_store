<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\OrderService;
use App\Services\Store\PriceChanged;
use App\Support\OrderRules;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * إنشاء طلب من السلة. الكونترولر يتحقق من شكل البيانات فقط،
 * والمنطق (المخزون، الأسعار، العنوان، الدفع، التوصيل) في OrderService.
 */
class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    public function store(Request $request): JsonResponse|RedirectResponse
    {
        // المستخدم دائماً من الجلسة، وليس من بيانات الطلب
        $user = $request->user();

        // عند تفعيل رموز التحقق: لا طلبات قبل تأكيد البريد
        if (config('store.auth_codes.enabled') && ! $user->email_verified_at) {
            $message = __('يرجى تأكيد بريدك الإلكتروني أولاً من صفحة رمز التحقق، ثم أعد إرسال الطلب.');

            return $request->expectsJson()
                ? response()->json(['message' => $message, 'verify_url' => route('verification.notice')], 403)
                : redirect()->route('verification.notice')->withErrors(['code' => $message]);
        }

        $validated = $request->validate(OrderRules::rules(), OrderRules::messages());

        try {
            $order = $this->placeOnce($user, $validated);
        } catch (PriceChanged $change) {
            $message = __('تغيّر السعر بعد أن فتحت السلة، والمجموع الآن :total ليرة جديدة. إن كان يناسبك أكّد الطلب مرة ثانية.', ['total' => number_format($change->total)]);

            return $request->expectsJson()
                ? response()->json(['code' => 'PRICE_CHANGED', 'message' => $message, 'total' => $change->total, 'prices' => $change->prices, 'delivery_fee' => $change->deliveryFee], 409)
                : back()->withErrors(['items' => $message]);
        }

        if (! $request->expectsJson()) {
            return redirect()->away($order['whatsapp_url']);
        }

        return response()->json(['order' => $order], 201);
    }

    /** نفس المحاولة وصلت مرتين (نت ضعيف): ترجع الطلب الأول ولا تنشئ ثانياً. التطبيق: AppOrders::place */
    private function placeOnce(Authenticatable $user, array $data): array
    {
        if (empty($data['request_key'])) {
            return $this->orders->place($user, $data);
        }
        $key = "site-order:{$user->getAuthIdentifier()}:" . sha1($data['request_key']);

        return Cache::lock("{$key}:lock", 30)->block(20, function () use ($user, $data, $key) {
            $order = Cache::get($key) ?? $this->orders->place($user, $data);
            Cache::put($key, $order, now()->addHour());

            return $order;
        });
    }
}
