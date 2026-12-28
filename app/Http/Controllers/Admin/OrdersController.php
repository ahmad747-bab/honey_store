<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminOrders;
use App\Services\Store\ShamCash;
use App\Support\Arabic;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** طلبات المتجر في لوحة الإدارة. المنطق في AdminOrders، وأي رفض منه يرجع كرسالة خطأ في الصفحة */
class OrdersController extends Controller
{
    public function __construct(private readonly AdminOrders $orders)
    {
    }

    public function index(Request $request): View
    {
        $counts = $this->orders->counts();
        $filter = $request->text('status', 'all');
        $filter = isset($counts[$filter]) ? $filter : 'all';
        $search = trim($request->text('q'));
        $current = $request->integer('order') ?: null;

        return view('admin.orders.index', [
            'counts'   => $counts,
            'filter'   => $filter,
            'search'   => $search,
            'orders'   => $this->orders->page($filter, $search),
            'current'  => $current ? $this->orders->find($current) : null,
            'missing'  => $current,
            'couriers' => $this->orders->couriers(),
            // روابط القائمة تحافظ على التصنيف والبحث والصفحة
            'query'    => array_filter(['status' => $filter === 'all' ? null : $filter, 'q' => $search, 'page' => $request->integer('page') > 1 ? $request->integer('page') : null]),
        ]);
    }

    /** معاينة "بلّش تجهيز الكل" قبل التنفيذ */
    public function waiting(): View
    {
        return view('admin.orders.waiting', $this->orders->waiting());
    }

    public function advance(Request $request, int $order): RedirectResponse
    {
        $data = $request->validate([
            'from'    => ['required', Rule::in(array_keys(AdminOrders::NEXT))],
            'courier' => ['nullable', 'integer'],
            'paid'    => ['nullable', 'boolean'],
            'unpaid'  => ['nullable', 'boolean'],
        ]);

        return $this->done($this->orders->advance($order, $data['from'], $request->user(), isset($data['courier']) ? (int) $data['courier'] : null, (bool) ($data['paid'] ?? false), (bool) ($data['unpaid'] ?? false)));
    }

    public function courier(Request $request, int $order): RedirectResponse
    {
        $data = $request->validate(['courier' => ['required', 'integer']], ['courier.required' => 'اختار المندوب أول.']);

        return $this->done($this->orders->assign($order, (int) $data['courier'], $request->user()));
    }

    public function payment(Request $request, int $order): RedirectResponse
    {
        return $this->done($this->orders->confirmPayment($order, $request->user()));
    }

    public function paymentNotFound(int $order): RedirectResponse
    {
        return $this->done($this->orders->paymentNotFound($order));
    }

    /** رجّع للزبون مصاري طلب ملغى */
    public function refund(Request $request, int $order): RedirectResponse
    {
        return $this->done($this->orders->refund($order, $request->user()));
    }

    /** صورة التحويل التي أرسلها الزبون */
    public function receipt(int $order, ShamCash $shamCash): StreamedResponse
    {
        return $shamCash->receipt($order) ?? abort(404);
    }

    /** فاتورة جاهزة للطباعة */
    public function invoice(int $order): View
    {
        return view('admin.orders.invoice', ['order' => $this->orders->invoice($order) ?? abort(404)]);
    }

    public function cancel(Request $request, int $order): RedirectResponse
    {
        $data = $request->validate([
            'from'   => ['required', Rule::in(array_keys(AdminOrders::NEXT))],
            'reason' => ['required', Rule::in(AdminOrders::CANCEL_REASONS)],
        ], ['reason.required' => 'اختار سبب الإلغاء.']);

        return $this->done($this->orders->cancel($order, $data['from'], $data['reason']));
    }

    public function bulk(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'action'  => ['required', Rule::in(array_keys(AdminOrders::BULK))],
            'ids'     => ['required', 'array', 'max:200'],
            'ids.*'   => ['integer'],
            'courier' => ['nullable', 'integer', 'required_if:action,handover'],
        ], ['ids.required' => 'حدّد طلب واحد على الأقل.', 'courier.required_if' => 'اختار المندوب أول.']);

        $result = $this->orders->bulk(array_map('intval', $data['ids']), $data['action'], $request->user(), isset($data['courier']) ? (int) $data['courier'] : null);
        $count = fn (array $list) => Arabic::count(count($list), 'طلب', 'طلبين', 'طلبات');
        $skipped = $result['skipped'] ? 'تخطّينا ' . $count($result['skipped']) . ': ' . implode('، ', array_slice($result['skipped'], 0, 5)) . (count($result['skipped']) > 5 ? '…' : '.') : '';

        if (! $result['done']) {
            return back()->withErrors(['order' => $skipped]);
        }
        $said = ['prepare' => 'صار قيد التجهيز ', 'handover' => 'طلع مع المندوب '][$data['action']];

        return $this->done(trim($said . $count($result['done']) . '. ' . $skipped));
    }

    private function done(string $message): RedirectResponse
    {
        return back()->with('done', $message);
    }
}
