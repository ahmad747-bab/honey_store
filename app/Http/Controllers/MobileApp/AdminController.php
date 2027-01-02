<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminBusiness;
use App\Services\Admin\AdminMessages;
use App\Services\Admin\AdminOffers;
use App\Services\Admin\AdminOrders;
use App\Services\Admin\AdminProducts;
use App\Services\MobileApp\AppError;
use App\Services\Store\ShamCash;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * قسم الأدمن في التطبيق: المهام اليومية فقط، من نفس خدمات لوحة الموقع.
 * كل عملية ترجع { done: "رسالة النجاح" }، وأي رفض يرجع 422 برسالته العربية.
 */
class AdminController extends Controller
{
    public function home(AdminBoard $board): JsonResponse
    {
        $home = $board->home();

        return response()->json([
            'date' => $home['date'], 'today' => $home['today'], 'stages' => $home['stages'], 'week' => $home['week'],
            'desk' => array_map(fn (array $task) => ['key' => $task['key'], 'count' => $task['count'], 'label' => $task['label'], 'status' => $task['query']['status'] ?? null], array_values(array_filter($board->desk(), fn (array $task) => $task['key'] !== 'supply'))),   // الموردون بالموقع فقط
            'counts' => $board->counts(), 'newest' => $board->newestOrder(),
        ]);
    }

    // ===== الطلبات =====

    public function orders(Request $request, AdminOrders $orders): JsonResponse
    {
        return $this->page($orders->page($request->text('status', 'all'), $request->text('q')), $orders->counts());
    }

    public function order(int $id, AdminOrders $orders): JsonResponse
    {
        $file = $orders->find($id);
        if ($file && $file['transfer'] && $file['transfer']['receipt']) {
            $file['transfer']['receipt']['url'] = URL::temporarySignedRoute('app.admin.receipt', now()->addMinutes(10), ['id' => $id]);
        }

        if ($same = $file['transfer']['same'] ?? []) {   // التطبيق المركّب على الأجهزة يعرض الرقم كما يصله، فالتنبيه معه
            $file['transfer']['number'] .= "\n⚠️ نفس الرقم مبعوت كمان مع الطلب " . implode('، ', array_map(fn (array $o) => "#{$o['id']} ({$o['state']})", $same));
        }

        return $this->one($file, ['couriers' => $orders->couriers(), 'reasons' => AdminOrders::CANCEL_REASONS]);
    }

    /** معاينة "بلّش تجهيز الكل" */
    public function waiting(AdminOrders $orders): JsonResponse
    {
        return response()->json($orders->waiting());
    }

    public function prepareAll(Request $request, AdminOrders $orders): JsonResponse
    {
        $data = $request->validate(['ids' => ['required', 'array', 'max:200'], 'ids.*' => ['integer']]);
        $result = $orders->bulk(array_map('intval', $data['ids']), 'prepare', $request->user());

        return $this->done('صار قيد التجهيز ' . \App\Support\Arabic::count(count($result['done']), 'طلب', 'طلبين', 'طلبات') . '.' . ($result['skipped'] ? ' وانترك: ' . implode('، ', $result['skipped']) . '.' : ''));
    }

    public function advance(Request $request, int $id, AdminOrders $orders): JsonResponse
    {
        $data = $request->validate(['from' => ['required', Rule::in(array_keys(AdminOrders::NEXT))], 'courier' => ['nullable', 'integer'], 'paid' => ['nullable', 'boolean'], 'unpaid' => ['nullable', 'boolean']]);

        return $this->done($orders->advance($id, $data['from'], $request->user(), isset($data['courier']) ? (int) $data['courier'] : null, (bool) ($data['paid'] ?? false), (bool) ($data['unpaid'] ?? false)));
    }

    public function courier(Request $request, int $id, AdminOrders $orders): JsonResponse
    {
        return $this->done($orders->assign($id, (int) $request->validate(['courier' => ['required', 'integer']])['courier'], $request->user()));
    }

    public function payment(Request $request, int $id, AdminOrders $orders): JsonResponse
    {
        return $this->done($orders->confirmPayment($id, $request->user()));
    }

    public function paymentNotFound(int $id, AdminOrders $orders): JsonResponse
    {
        return $this->done($orders->paymentNotFound($id));
    }

    public function refund(Request $request, int $id, AdminOrders $orders): JsonResponse
    {
        return $this->done($orders->refund($id, $request->user()));
    }

    public function receipt(int $id, ShamCash $shamCash): StreamedResponse
    {
        return $shamCash->receipt($id) ?? throw new AppError('NOT_FOUND', 404);
    }

    public function cancel(Request $request, int $id, AdminOrders $orders): JsonResponse
    {
        $data = $request->validate(['from' => ['required', Rule::in(array_keys(AdminOrders::NEXT))], 'reason' => ['required', Rule::in(AdminOrders::CANCEL_REASONS)]]);

        return $this->done($orders->cancel($id, $data['from'], $data['reason']));
    }

    // ===== التجار والصيادلة =====

    public function businesses(Request $request, AdminBusiness $business): JsonResponse
    {
        return $this->page($business->page($request->text('status', 'all'), $request->text('q')), $business->counts());
    }

    public function business(int $id, AdminBusiness $business): JsonResponse
    {
        $file = $business->find($id);
        if ($file && $file['license']) {
            // الصورة تُطلب بلا توكن، فرابطها موقّع وينتهي بعد 10 دقائق
            $file['license']['url'] = URL::temporarySignedRoute('app.admin.license', now()->addMinutes(10), ['id' => $id]);
        }

        return $this->one($file, ['reasons' => AdminBusiness::REJECT_REASONS]);
    }

    public function license(int $id, AdminBusiness $business): StreamedResponse
    {
        return $business->licenseFile($id) ?? throw new AppError('NOT_FOUND', 404);
    }

    public function decide(Request $request, int $id, AdminBusiness $business): JsonResponse
    {
        $data = $request->validate([
            'decision' => ['required', Rule::in(['approve', 'reject', 'ask', 'withdraw'])], 'seen' => ['required', 'string'],
            'note' => ['nullable', 'string', 'max:500', 'required_unless:decision,approve'],
        ], ['note.*' => 'اكتب رسالتك لصاحب الحساب (لحد 500 حرف).']);

        return $this->done($business->decide($id, $data['decision'], $data['seen'], $data['note'] ?? null, $request->user()));
    }

    // ===== المنتجات =====

    public function products(Request $request, AdminProducts $products): JsonResponse
    {
        return response()->json(['items' => $products->list($request->text('status', 'all'), $request->text('q')), 'more' => false, 'counts' => $products->counts()]);
    }

    public function product(int $id, AdminProducts $products): JsonResponse
    {
        return $this->one($products->find($id));
    }

    public function sizes(Request $request, int $id, AdminProducts $products): JsonResponse
    {
        $data = $request->validate([
            'sizes' => ['required', 'array', 'max:50'], 'sizes.*.price' => ['required', 'numeric', 'min:0', 'max:100000000'], 'sizes.*.stock' => ['required', 'integer', 'min:0', 'max:1000000'],
            'sizes.*.was' => ['required', 'integer'], 'sizes.*.cost' => ['nullable', 'numeric', 'min:0'], 'sizes.*.active' => ['required', 'boolean'],
        ], ['sizes.*.price.*' => 'السعر لازم يكون رقم.', 'sizes.*.stock.*' => 'الكمية لازم تكون رقم صحيح.']);

        return $this->done($products->saveSizes($id, array_map(fn (array $s) => ['price' => (float) $s['price'], 'stock' => (int) $s['stock'], 'was' => (int) $s['was'],
            'cost' => (float) ($s['cost'] ?? 0) > 0 ? (float) $s['cost'] : null, 'active' => (bool) $s['active']], $data['sizes'])));
    }

    public function show(Request $request, int $id, AdminProducts $products): JsonResponse
    {
        return $this->done($products->show($id, $request->boolean('visible')));
    }

    // ===== العروض =====

    public function offers(Request $request, AdminOffers $offers): JsonResponse
    {
        $state = $request->text('status');

        return $this->page($offers->page(isset(AdminOffers::STATES[$state]) ? $state : 'running'), $offers->counts());
    }

    public function offer(int $id, AdminOffers $offers): JsonResponse
    {
        return $this->one($offers->find($id));
    }

    public function stopOffer(Request $request, int $id, AdminOffers $offers): JsonResponse
    {
        return $this->done($offers->stop($id, $request->boolean('season')));
    }

    public function restartOffer(int $id, AdminOffers $offers): JsonResponse
    {
        return $this->done($offers->restart($id));
    }

    // ===== الرسائل =====

    public function messages(Request $request, AdminMessages $messages): JsonResponse
    {
        return $this->page($messages->page($request->query('status') === 'done' ? 'done' : 'new'), $messages->counts());
    }

    public function message(int $id, AdminMessages $messages): JsonResponse
    {
        return $this->one($messages->find($id));
    }

    public function reply(Request $request, int $id, AdminMessages $messages): JsonResponse
    {
        return $this->done($messages->reply($id, trim($request->validate(['reply' => ['required', 'string', 'min:2', 'max:1000']], ['reply.*' => 'اكتب الرد (لحد 1000 حرف).'])['reply'])));
    }

    public function mark(Request $request, int $id, AdminMessages $messages): JsonResponse
    {
        return $this->done($messages->mark($id, $request->validate(['state' => ['required', 'in:new,done']])['state']));
    }

    // =====

    /** @param array<string, int> $counts */
    private function page(LengthAwarePaginator $list, array $counts): JsonResponse
    {
        return response()->json(['items' => $list->items(), 'more' => $list->hasMorePages(), 'counts' => $counts]);
    }

    private function one(?array $item, array $extra = []): JsonResponse
    {
        return $item === null ? throw new AppError('NOT_FOUND', 404, 'ما لقيناه. حدّث القائمة.') : response()->json($item + $extra);
    }

    private function done(string $message): JsonResponse
    {
        return response()->json(['done' => $message]);
    }
}
