<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\OrderService;
use App\Services\Store\ShamCash;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** دفع طلب بشام كاش: الزبون يمسح باركود المتجر، يحوّل، ثم يرسل رقم العملية أو صورتها */
class OrderPaymentController extends Controller
{
    public function __construct(private readonly OrderService $orders, private readonly ShamCash $shamCash)
    {
    }

    public function show(Request $request, int $order): View|RedirectResponse
    {
        $view = $this->orders->find($request->user(), $order) ?? abort(404);

        return $view['transfer'] === null ? redirect()->to(route('account.orders') . "#order-{$order}")
            : view('account.pay', ['order' => $view, 'account' => $this->shamCash->account()]);
    }

    public function send(Request $request, int $order): RedirectResponse
    {
        $data = $request->validate(['number' => ['nullable', 'string', 'max:100'], 'receipt' => ShamCash::RECEIPT_RULES], [
            'number.max'       => __('رقم العملية أطول من اللازم.'),
            'receipt.mimes'    => __('ارفع صورة التحويل بصيغة JPG أو PNG، أو ملف PDF.'),
            'receipt.max'      => __('حجم الملف أكبر من 10 ميغابايت.'),
            'receipt.uploaded' => __('ما اكتمل رفع الملف. جرّب مرة ثانية بملف أصغر.'),
        ]);
        $sent = $this->shamCash->send($request->user(), $order, $data['number'] ?? null, $request->file('receipt'));

        return redirect()->route('account.orders.pay', $order)->with(...$sent
            ? ['flash', ['ar' => 'وصلنا تحويلك. سنتأكد منه ونخبرك.', 'en' => 'We got your transfer details. We will check and let you know.']]
            : ['flash_error', ['ar' => 'لا يوجد مبلغ مطلوب على هذا الطلب.', 'en' => 'There is nothing to pay on this order.']]);
    }

    public function qr(): StreamedResponse
    {
        return $this->shamCash->qrImage() ?? abort(404);
    }
}
