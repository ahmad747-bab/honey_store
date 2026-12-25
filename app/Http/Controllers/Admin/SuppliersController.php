<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\ReadsSupplyForms;
use App\Http\Controllers\Controller;
use App\Services\Admin\AdminSuppliers;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** الموردون وطلبات التوريد. المنطق في AdminSuppliers */
class SuppliersController extends Controller
{
    use ReadsSupplyForms;

    public function __construct(private readonly AdminSuppliers $suppliers)
    {
    }

    /** طلبات التوريد */
    public function index(Request $request): View
    {
        $counts = $this->suppliers->counts();
        $filter = (string) $request->query('status', 'all');
        $filter = isset($counts[$filter]) && $filter !== 'suppliers' ? $filter : 'all';
        $current = $request->integer('supply') ?: null;

        return view('admin.suppliers.orders', [
            'counts' => $counts, 'filter' => $filter, 'orders' => $this->suppliers->orders($filter),
            'current' => $current ? $this->suppliers->order($current) : null, 'missing' => $current,
            'query' => array_filter(['status' => $filter === 'all' ? null : $filter, 'page' => $request->integer('page') > 1 ? $request->integer('page') : null]),
        ]);
    }

    /** الموردون وقوائم أسعارهم */
    public function list(Request $request): View
    {
        $current = $request->integer('supplier') ?: null;

        return view('admin.suppliers.list', [
            'counts' => $this->suppliers->counts(), 'suppliers' => $this->suppliers->suppliers(),
            'current' => $current ? $this->suppliers->supplier($current) : null, 'missing' => $current,
            'sizes' => $current ? $this->suppliers->sizesFor($current) : [],
        ]);
    }

    public function save(Request $request, ?int $supplier = null): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'], 'contact_name' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:20'], 'city' => ['nullable', 'string', 'max:80'], 'notes' => ['nullable', 'string', 'max:500'],
        ], ['name.required' => 'اكتب اسم المورد.', '*.max' => 'في نص أطول من اللازم.']);
        $id = $this->suppliers->saveSupplier($supplier, $data + ['is_active' => $supplier === null || $request->boolean('is_active')]);

        return redirect()->route('admin.suppliers.list', ['supplier' => $id])->with('done', $supplier === null ? "انضاف المورد {$data['name']}. ضيف أسعاره، أو ابعتله رابط صفحته وهو بيعبّيها." : "انحفظت معلومات {$data['name']}.");
    }

    public function price(Request $request, int $supplier): RedirectResponse
    {
        return back()->with('done', $this->suppliers->savePrice($supplier, ...array_values($this->readPrice($request))));
    }

    public function prices(Request $request, int $supplier): RedirectResponse
    {
        return back()->with('done', $this->suppliers->savePrices($supplier, $this->readPrices($request)));
    }

    /** نموذج طلب توريد. variant = وصلنا من زر "اطلب من المورد" على حجم خلص */
    public function create(Request $request): View
    {
        $wanted = $request->integer('variant') ?: null;
        $sellers = $this->suppliers->sellersOf($wanted);
        $supplier = $request->integer('supplier') ?: ($sellers[0]['id'] ?? null);
        $supplier = collect($sellers)->contains('id', $supplier) ? $supplier : ($sellers[0]['id'] ?? null);

        return view('admin.suppliers.create', [
            'sellers' => $sellers, 'supplier' => $supplier, 'wanted' => $wanted, 'wantedName' => $wanted ? $this->suppliers->sizeName($wanted) : null,
            'lines' => $supplier ? $this->suppliers->orderLines($supplier, $wanted) : [],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'supplier' => ['required', 'integer'], 'notes' => ['nullable', 'string', 'max:500'], 'lines' => ['required', 'array'],
            'lines.*.quantity' => ['nullable', 'integer', 'min:0', 'max:100000'], 'lines.*.price' => ['required', ...self::PRICE],
        ], $this->messages());
        $id = $this->suppliers->place((int) $data['supplier'], array_map(fn ($l) => ['quantity' => (int) ($l['quantity'] ?? 0), 'price' => (float) $l['price']], $data['lines']), $data['notes'] ?? null, $request->user());

        return redirect()->route('admin.suppliers', ['supply' => $id])->with('done', "انحفظ طلب التوريد #{$id}" . ($this->suppliers->order($id)['notified'] ? ' ورن عند المورد. ' : '. ابعته للمورد، و') . 'أول ما يجاوب بترن اللوحة.');
    }

    public function answer(Request $request, int $supply): RedirectResponse
    {
        return back()->with('done', $this->suppliers->answer($supply, $this->readAnswers($request)));
    }

    /** موافق على السعر الآخر الذي طلبه المورد من صفحته */
    public function accept(int $supply): RedirectResponse
    {
        return back()->with('done', $this->suppliers->accept($supply));
    }

    public function receive(Request $request, int $supply): RedirectResponse
    {
        $data = $request->validate([
            'lines' => ['required', 'array'], 'lines.*.arrived' => ['required', 'integer', 'min:0', 'max:100000'], 'lines.*.good' => ['required', 'integer', 'min:0', 'max:100000'],
            'shipping' => ['nullable', 'numeric', 'min:0', 'max:100000000'],
        ], $this->messages());

        return back()->with('done', $this->suppliers->receive($supply, array_map(fn ($l) => ['arrived' => (int) $l['arrived'], 'good' => (int) $l['good']], $data['lines']), (float) ($data['shipping'] ?? 0)));
    }

    public function cancel(int $supply): RedirectResponse
    {
        return back()->with('done', $this->suppliers->cancel($supply));
    }
}
