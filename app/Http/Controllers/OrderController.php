<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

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
            $message = 'يرجى تأكيد بريدك الإلكتروني أولاً من صفحة رمز التحقق، ثم أعد إرسال الطلب.';

            return $request->expectsJson()
                ? response()->json(['message' => $message, 'verify_url' => route('verification.notice')], 403)
                : redirect()->route('verification.notice')->withErrors(['code' => $message]);
        }

        $validated = $request->validate([
            // إما عنوان محفوظ للمستخدم، أو مدينة + عنوان تفصيلي جديد
            'address_id'                 => ['nullable', 'integer'],
            'city'                       => ['required_without:address_id', 'nullable', 'string', 'max:100'],
            'street_address'             => ['required_without:address_id', 'nullable', 'string', 'max:500'],
            'quote_id'                   => ['nullable', 'integer'],
            'payment_method'             => ['nullable', 'string', Rule::in(array_keys(config('store.payment_methods')))],
            'items'                      => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_variant_id' => ['required', 'integer'],
            'items.*.quantity'           => ['required', 'integer', 'min:1', 'max:1000'],
        ], [
            'city.required_without'           => 'يرجى إدخال المدينة.',
            'street_address.required_without' => 'يرجى إدخال عنوان التوصيل بالتفصيل.',
            'payment_method.in'               => 'طريقة الدفع غير مدعومة.',
            'items.required'                  => 'السلة فارغة.',
        ]);

        $order = $this->orders->place($user, $validated);

        if (! $request->expectsJson()) {
            return redirect()->away($order['whatsapp_url']);
        }

        return response()->json(['order' => $order], 201);
    }
}
