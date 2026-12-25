<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminProducts;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** المنتجات والمخزون. المنطق في AdminProducts */
class ProductsController extends Controller
{
    private const MAX_PRICE = 10_000_000;
    private const MAX_STOCK = 100_000;

    public function __construct(private readonly AdminProducts $products)
    {
    }

    public function index(Request $request): View
    {
        $counts = $this->products->counts();
        $filter = (string) $request->query('status', 'all');
        $filter = isset($counts[$filter]) ? $filter : 'all';
        $search = trim((string) $request->query('q'));
        $current = $request->integer('product') ?: null;

        return view('admin.products.index', [
            'counts'   => $counts,
            'filter'   => $filter,
            'search'   => $search,
            'products' => $this->products->list($filter, $search),
            'current'  => $current ? $this->products->find($current) : null,
            'missing'  => $current,
            'query'    => array_filter(['status' => $filter === 'all' ? null : $filter, 'q' => $search]),
        ]);
    }

    public function sizes(Request $request, int $product): RedirectResponse
    {
        $data = $request->validate([
            'sizes'         => ['required', 'array', 'max:50'],
            'sizes.*.price' => ['required', 'numeric', 'min:0', 'max:' . self::MAX_PRICE],
            'sizes.*.stock' => ['required', 'integer', 'min:0', 'max:' . self::MAX_STOCK],
            'sizes.*.was'   => ['required', 'integer'],
            'sizes.*.cost'  => ['nullable', 'numeric', 'min:0', 'max:' . self::MAX_PRICE],
            'sizes.*.active' => ['nullable', 'boolean'],
        ], $this->messages());

        return back()->with('done', $this->products->saveSizes($product, array_map(fn (array $s) => [
            'price' => (float) $s['price'], 'stock' => (int) $s['stock'], 'was' => (int) $s['was'],
            'cost' => isset($s['cost']) && (float) $s['cost'] > 0 ? (float) $s['cost'] : null, 'active' => (bool) ($s['active'] ?? false),
        ], $data['sizes'])));
    }

    public function addSize(Request $request, int $product): RedirectResponse
    {
        $data = $request->validate([
            'grams' => ['nullable', 'integer', 'min:1', 'max:50000', 'required_without:label'],
            'label' => ['nullable', 'string', 'max:40'],
            'price' => ['required', 'numeric', 'gt:0', 'max:' . self::MAX_PRICE],
            'stock' => ['required', 'integer', 'min:0', 'max:' . self::MAX_STOCK],
        ], $this->messages());

        return back()->with('done', $this->products->addSize($product, isset($data['grams']) ? (int) $data['grams'] : null, $data['label'] ?? null, (float) $data['price'], (int) $data['stock']));
    }

    public function show(Request $request, int $product): RedirectResponse
    {
        return back()->with('done', $this->products->show($product, $request->boolean('visible')));
    }

    /** نموذج منتج جديد، أو تعديل معلومات منتج */
    public function form(?int $product = null): View
    {
        return view('admin.products.form', ['product' => $this->products->form($product) ?? abort(404), 'categories' => $this->products->categories()]);
    }

    public function save(Request $request, ?int $product = null): RedirectResponse
    {
        $image = ['image', 'mimes:jpg,jpeg,png,webp', 'max:10240'];
        $data = $request->validate([
            'name_ar'  => ['required', 'string', 'max:150'],
            'name_en'  => ['required', 'string', 'max:150'],
            'category' => ['required', Rule::in(array_keys($this->products->categories()))],
            'image'    => [$product === null ? 'required' : 'nullable', ...$image],
            'detail'   => ['nullable', ...$image],
            'pairs'    => ['nullable', 'array'],
            'pairs.*'  => ['array', 'max:20'],
            'pairs.*.*.label' => ['nullable', 'string', 'max:80'],
            'pairs.*.*.text'  => ['nullable', 'string', 'max:600'],
            ...($product === null ? [
                'sizes'         => ['required', 'array', 'min:1', 'max:10'],
                'sizes.*.grams' => ['nullable', 'integer', 'min:1', 'max:50000', 'distinct'],
                'sizes.*.price' => ['required', 'numeric', 'gt:0', 'max:' . self::MAX_PRICE],
                'sizes.*.stock' => ['required', 'integer', 'min:0', 'max:' . self::MAX_STOCK],
                'sizes.*.cost'  => ['nullable', 'numeric', 'min:0', 'max:' . self::MAX_PRICE],
            ] : []),
        ], $this->messages());

        // سطر ناقص (عنوان بلا شرح أو العكس) يُترك، والفارغ يُحفظ null
        $data['pairs'] = collect(['benefits_ar', 'specs_ar', 'benefits_en', 'specs_en'])->mapWithKeys(fn ($field) => [$field => collect($data['pairs'][$field] ?? [])
            ->map(fn ($p) => ['label' => trim((string) ($p['label'] ?? '')), 'text' => trim((string) ($p['text'] ?? ''))])
            ->filter(fn ($p) => $p['label'] !== '' && $p['text'] !== '')->values()->all() ?: null])->all();
        $data['sizes'] = array_map(fn ($s) => [
            'grams' => isset($s['grams']) ? (int) $s['grams'] : null, 'label' => null, 'price' => (float) $s['price'], 'stock' => (int) $s['stock'],
            'cost' => isset($s['cost']) && (float) $s['cost'] > 0 ? (float) $s['cost'] : null,
        ], array_values($data['sizes'] ?? []));
        $data['category'] = (int) $data['category'];

        $id = $this->products->save($product, $data, $request->file('image'), $request->file('detail'));

        return redirect()->route('admin.products', ['product' => $id])
            ->with('done', $product === null ? "انضاف {$data['name_ar']} وصار ظاهر بالموقع والتطبيق." : "انحفظت معلومات {$data['name_ar']}.");
    }

    /** نافذة تعبئة اللي خلص */
    public function refillForm(): View
    {
        return view('admin.products.refill', ['sizes' => $this->products->toRefill()]);
    }

    public function refill(Request $request): RedirectResponse
    {
        $data = $request->validate(['add' => ['required', 'array'], 'add.*' => ['nullable', 'integer', 'min:0', 'max:' . self::MAX_STOCK]], $this->messages());

        return back()->with('done', $this->products->refill(array_map('intval', $data['add'])));
    }

    /** تغيير الأسعار بنسبة: المعاينة أولاً */
    public function prices(Request $request): View
    {
        $data = $request->validate($this->priceRules(false), $this->messages());
        $percent = $this->percent($data);
        $category = isset($data['category']) ? (int) $data['category'] : null;

        return view('admin.products.prices', ['percent' => $percent, 'category' => $category, 'categories' => $this->products->categories(),
            'preview' => $percent != 0 ? $this->products->pricePreview($percent, $category) : null]);
    }

    public function changePrices(Request $request): RedirectResponse
    {
        $data = $request->validate($this->priceRules(true) + ['seen' => ['required', 'string']], $this->messages());

        return redirect()->route('admin.products')->with('done', $this->products->changePrices($this->percent($data), isset($data['category']) ? (int) $data['category'] : null, $data['seen']));
    }

    private function priceRules(bool $required): array
    {
        return ['way' => ['nullable', 'in:up,down'], 'by' => [$required ? 'required' : 'nullable', 'numeric', 'gt:0', request('way') === 'down' ? 'max:50' : 'max:100'], 'category' => ['nullable', Rule::in(array_keys($this->products->categories()))]];
    }

    private function percent(array $data): float
    {
        return (float) ($data['by'] ?? 0) * (($data['way'] ?? 'up') === 'down' ? -1 : 1);
    }

    private function messages(): array
    {
        return [
            'name_ar.required'       => 'اكتب اسم المنتج بالعربي.',
            'name_en.required'       => 'اكتب اسم المنتج بالإنكليزي (بيظهر بالنسخة الإنكليزية وبالرابط).',
            'category.*'             => 'اختار قسم المنتج.',
            'image.required'         => 'ارفع صورة للمنتج.',
            'image.*'                => 'الصورة لازم تكون JPG أو PNG أو WEBP وأصغر من 10 ميغا.',
            'detail.*'               => 'الصورة التانية لازم تكون JPG أو PNG أو WEBP وأصغر من 10 ميغا.',
            'sizes.required'         => 'ضيف حجم واحد على الأقل.',
            'sizes.*.grams.distinct' => 'في حجم مكرر مرتين.',
            'sizes.*.grams.*'        => 'الوزن بالغرام لازم يكون رقم صحيح.',
            'sizes.*.price.*'        => 'السعر لازم يكون رقم أكبر من صفر.',
            'sizes.*.stock.*'        => 'الكمية لازم تكون رقم صحيح من 0 لـ 100,000.',
            'sizes.*.cost.*'         => 'الكلفة لازم تكون رقم.',
            'grams.*'                => 'اكتب الوزن بالغرام، أو اسم للحجم.',
            'price.*'                => 'السعر لازم يكون رقم أكبر من صفر.',
            'stock.*'                => 'الكمية لازم تكون رقم صحيح من 0 لـ 100,000.',
            'add.*.*'                => 'الكمية لازم تكون رقم صحيح من 0 لـ 100,000.',
            'by.*'                   => 'النسبة لازم تكون أكبر من صفر: لحد 100% للرفع و50% للتنزيل.',
            'pairs.*.*.*.max'        => 'في نص طويل كتير بالفوائد أو المواصفات.',
        ];
    }
}
