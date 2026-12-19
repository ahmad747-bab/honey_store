<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\OrderService;
use App\Support\OrderRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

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

        $order = $this->orders->place($user, $validated);

        if (! $request->expectsJson()) {
            return redirect()->away($order['whatsapp_url']);
        }

        return response()->json(['order' => $order], 201);
    }
}
