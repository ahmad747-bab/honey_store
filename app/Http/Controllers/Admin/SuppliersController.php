<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminSuppliers;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** الموردون وطلبات التوريد. المنطق في AdminSuppliers */
class SuppliersController extends Controller
{
    private const PRICE = ['numeric', 'gt:0', 'max:100000000'];
    private const PACK = ['integer', 'min:1', 'max:1000'];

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

        return redirect()->route('admin.suppliers.list', ['supplier' => $id])->with('done', $supplier === null ? "انضاف المورد {$data['name']}. ضيف أسعاره هلأ." : "انحفظت معلومات {$data['name']}.");
    }

    public function price(Request $request, int $supplier): RedirectResponse
    {
        $data = $request->validate(['size' => ['required', 'integer'], 'pack' => ['required', ...self::PACK], 'price' => ['required', ...self::PRICE]], $this->messages());

        return back()->with('done', $this->suppliers->savePrice($supplier, (int) $data['size'], (int) $data['pack'], (float) $data['price']));
    }

    public function prices(Request $request, int $supplier): RedirectResponse
    {
        $data = $request->validate(['rows' => ['required', 'array'], 'rows.*.pack' => ['required', ...self::PACK], 'rows.*.price' => ['required', ...self::PRICE], 'rows.*.remove' => ['nullable', 'boolean']], $this->messages());

        return back()->with('done', $this->suppliers->savePrices($supplier, array_map(fn ($r) => ['pack' => (int) $r['pack'], 'price' => (float) $r['price'], 'remove' => (bool) ($r['remove'] ?? false)], $data['rows'])));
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
            'lines.*.cartons' => ['nullable', 'integer', 'min:0', 'max:1000'], 'lines.*.price' => ['required', ...self::PRICE],
        ], $this->messages());
        $id = $this->suppliers->place((int) $data['supplier'], array_map(fn ($l) => ['cartons' => (int) ($l['cartons'] ?? 0), 'price' => (float) $l['price']], $data['lines']), $data['notes'] ?? null, $request->user());

        return redirect()->route('admin.suppliers', ['supply' => $id])->with('done', "انحفظ طلب التوريد #{$id}. ابعته للمورد بواتساب، وبعدها سجّل جوابه.");
    }

    public function answer(Request $request, int $supply): RedirectResponse
    {
        $data = $request->validate(['answers' => ['required', 'array'], 'answers.*.answer' => ['required', 'in:agreed,other_price,unavailable'], 'answers.*.price' => ['nullable', ...self::PRICE]], $this->messages());

        return back()->with('done', $this->suppliers->answer($supply, array_map(fn ($a) => ['answer' => $a['answer'], 'price' => isset($a['price']) ? (float) $a['price'] : null], $data['answers'])));
    }

    public function receive(Request $request, int $supply): RedirectResponse
    {
        $data = $request->validate([
            'lines' => ['required', 'array'], 'lines.*.cartons' => ['required', 'integer', 'min:0', 'max:1000'], 'lines.*.good' => ['required', 'integer', 'min:0', 'max:1000000'],
            'shipping' => ['nullable', 'numeric', 'min:0', 'max:100000000'],
        ], $this->messages());

        return back()->with('done', $this->suppliers->receive($supply, array_map(fn ($l) => ['cartons' => (int) $l['cartons'], 'good' => (int) $l['good']], $data['lines']), (float) ($data['shipping'] ?? 0)));
    }

    public function cancel(int $supply): RedirectResponse
    {
        return back()->with('done', $this->suppliers->cancel($supply));
    }

    private function messages(): array
    {
        return [
            'size.*' => 'اختار الحجم.', '*.pack.*' => 'عدد القطع بالكرتونة لازم يكون رقم صحيح.', 'pack.*' => 'عدد القطع بالكرتونة لازم يكون رقم صحيح.', 'rows.*.pack.*' => 'عدد القطع بالكرتونة لازم يكون رقم صحيح.',
            'price.*' => 'سعر الكرتونة لازم يكون رقم أكبر من صفر.', 'rows.*.price.*' => 'سعر الكرتونة لازم يكون رقم أكبر من صفر.', 'lines.*.price.*' => 'سعر الكرتونة لازم يكون رقم أكبر من صفر.', 'answers.*.price.*' => 'السعر الجديد لازم يكون رقم أكبر من صفر.',
            'answers.*.answer.*' => 'سجّل جواب المورد لكل الأصناف.', 'lines.*.cartons.*' => 'عدد الكراتين لازم يكون رقم صحيح.', 'lines.*.good.*' => 'القطع الصالحة لازم تكون رقم صحيح.', 'shipping.*' => 'أجرة الشحن لازم تكون رقم.',
        ];
    }
}
