<?php

namespace App\Services\Admin;

use App\Models\Category;
use App\Models\Offer;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Support\Arabic;
use App\Support\ProductImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * المنتجات والمخزون من جهة الأدمن: القائمة، الأسعار والكميات والكلفة، منتج جديد، التعبئة، وتغيير الأسعار بنسبة.
 * المنتج لا يُحذف (طلبات قديمة تشير إليه): يُخفى من الموقع.
 */
class AdminProducts
{
    public const FILTERS = ['all' => 'الكل', 'out' => 'خلص', 'low' => 'قرّب يخلص', 'hidden' => 'مخفي'];

    // ===== القراءة =====

    /** @return Collection<int, array> كل المنتجات (عددها صغير)، ومن ينقصه شيء أولاً */
    public function list(string $filter = 'all', string $search = ''): Collection
    {
        $search = trim($search);

        return Product::with('category', 'variants')->orderBy('category_id')->orderBy('sort_order')->orderBy('id')->get()
            ->when($search !== '', fn (Collection $all) => $all->filter(fn (Product $p) => $this->matches($p, $search)))
            ->map(fn (Product $p) => $this->row($p))
            ->filter(fn (array $row) => match ($filter) {
                'out'    => $row['active'] && $row['out'] > 0,
                'low'    => $row['active'] && $row['low'] > 0,
                'hidden' => ! $row['active'],
                default  => true,
            })->values();
    }

    /** @return array<string, int> */
    public function counts(): array
    {
        $all = $this->list();

        return ['all' => $all->count(), 'out' => $all->where('active', true)->where('out', '>', 0)->count(),
            'low' => $all->where('active', true)->where('low', '>', 0)->count(), 'hidden' => $all->where('active', false)->count()];
    }

    public function find(int $id): ?array
    {
        $product = Product::with('category', 'variants')->find($id);
        if (! $product) {
            return null;
        }
        $offers = Offer::where('product_id', $id)->where('is_active', true)->where('starts_at', '<=', now())
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()))->get();
        $sold = OrderItem::query()->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('product_variants AS v', 'v.id', '=', 'order_items.product_variant_id')
            ->where('v.product_id', $id)->where('orders.order_status', '<>', 'cancelled')->where('orders.created_at', '>=', now()->subDays(30))
            ->selectRaw('COALESCE(SUM(order_items.quantity), 0) AS n, COALESCE(SUM(order_items.subtotal), 0) AS sales,
                COALESCE(SUM(order_items.quantity * COALESCE(order_items.unit_cost, v.cost_price, v.base_price * ?)), 0) AS cost', [config('store.estimated_cost_ratio')])
            ->toBase()->first();

        return $this->row($product) + [
            'slug'   => $product->slug,
            'site'   => url($product->category?->slug === Category::HONEY ? '/honey-types' : '/bee-products') . '#product-' . $product->slug,
            'offers' => $offers->map(fn (Offer $o) => $o->is_secret ? 'عرض ملكي' : ($o->title_ar ?: 'عرض'))->unique()->values()->all(),
            'sold'   => ['count' => (int) $sold->n, 'sales' => (float) $sold->sales, 'profit' => (float) $sold->sales - (float) $sold->cost],
            'sizes'  => $product->variants->map(fn (ProductVariant $v) => $this->size($v))->all(),
        ];
    }

    /** بيانات نموذج التعديل (أو نموذج فارغ لمنتج جديد) */
    public function form(?int $id = null): ?array
    {
        $product = $id === null ? new Product(['is_active' => true]) : Product::find($id);
        if (! $product) {
            return null;
        }

        return [
            'id'         => $product->id,
            'name_ar'    => $product->name_ar,
            'name_en'    => $product->name_en,
            'category'   => $product->category_id,
            'image'      => $product->image_url ? asset($product->image_url) : null,
            'detail'     => $product->detail_image_url ? asset($product->detail_image_url) : null,
            'pairs'      => collect(['benefits_ar', 'specs_ar', 'benefits_en', 'specs_en'])->mapWithKeys(fn ($f) => [$f => $product->$f ?? []])->all(),
        ];
    }

    /** @return array<int, string> */
    public function categories(): array
    {
        return Category::orderBy('sort_order')->pluck('name_ar', 'id')->all();
    }

    /** الأحجام التي خلصت أو قاربت، الأقل كمية أولاً */
    public function toRefill(): array
    {
        return ProductVariant::with('product')->where('is_active', true)->where('stock_quantity', '<=', config('store.low_stock'))
            ->whereHas('product', fn ($q) => $q->where('is_active', true))->orderBy('stock_quantity')->orderBy('product_id')->orderBy('sort_order')->get()
            ->map(fn (ProductVariant $v) => ['id' => $v->id, 'name' => $v->product->name_ar, 'size' => $v->weight_label, 'stock' => $v->stock_quantity])->all();
    }

    /** معاينة تغيير الأسعار بنسبة: كل حجم معروض بسعره القديم والجديد */
    public function pricePreview(float $percent, ?int $category): array
    {
        $rows = $this->priced($category)->get()->map(fn (ProductVariant $v) => [
            'id' => $v->id, 'name' => $v->product->name_ar, 'size' => $v->weight_label, 'from' => (float) $v->base_price,
            'to' => $to = $this->shifted((float) $v->base_price, $percent), 'loss' => $to < $v->cost() && ! $v->costIsEstimated(),
        ])->all();

        return ['rows' => $rows, 'seen' => md5(json_encode(array_map(fn ($r) => [$r['id'], $r['from'], $r['to']], $rows)))];
    }

    private function row(Product $product): array
    {
        $shown = $product->variants->filter(fn (ProductVariant $v) => $v->is_active && (float) $v->base_price > 0);
        $low = config('store.low_stock');

        return [
            'id'       => $product->id,
            'name'     => $product->name_ar,
            'category' => (string) $product->category?->name_ar,
            'image'    => $product->image_url ? asset($product->image_url) : null,
            'active'   => (bool) $product->is_active,
            'count'    => $shown->count(),
            'from'     => (float) $shown->min('base_price'),
            'to'       => (float) $shown->max('base_price'),
            'stock'    => (int) $shown->sum('stock_quantity'),
            'out'      => $shown->where('stock_quantity', 0)->count(),
            'low'      => $shown->where('stock_quantity', '>', 0)->where('stock_quantity', '<=', $low)->count(),
        ];
    }

    private function size(ProductVariant $v): array
    {
        return [
            'id'        => $v->id,
            'label'     => $v->weight_label,
            'price'     => (float) $v->base_price,
            'stock'     => (int) $v->stock_quantity,
            'active'    => (bool) $v->is_active,
            'cost'      => $v->cost_price === null ? null : (float) $v->cost_price,
            'estimated' => $v->costIsEstimated(),
            'state'     => ! $v->is_active ? 'off' : ($v->stock_quantity === 0 ? 'out' : ($v->stock_quantity <= config('store.low_stock') ? 'low' : 'ok')),
        ];
    }

    private function matches(Product $product, string $search): bool
    {
        $plain = fn (string $s) => mb_strtolower(strtr($s, ['أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ة' => 'ه', 'ى' => 'ي']));

        return str_contains($plain("{$product->name_ar} {$product->name_en} " . $product->variants->pluck('sku')->implode(' ')), $plain($search));
    }

    // ===== التغيير =====

    /**
     * أسعار وكميات أحجام منتج واحد.
     * الكمية تُحفظ كفرق عمّا كان ظاهراً (was): لو انباعت قطعة أثناء التعديل لا ترجع للمخزون بالغلط.
     *
     * @param array<int, array{price:float, stock:int, was:int, cost:?float, active:bool}> $sizes
     */
    public function saveSizes(int $productId, array $sizes): string
    {
        return DB::transaction(function () use ($productId, $sizes) {
            $product = Product::find($productId) ?? $this->refuse('هالمنتج مو موجود.');
            foreach (ProductVariant::where('product_id', $productId)->whereKey(array_keys($sizes))->orderBy('id')->lockForUpdate()->get() as $variant) {
                $new = $sizes[$variant->id];
                if ($new['active'] && $new['price'] <= 0) {
                    $this->refuse("حط سعر لحجم {$variant->weight_label} قبل ما تعرضه.");
                }
                $variant->update([
                    'base_price'     => $new['price'],
                    'stock_quantity' => max(0, $variant->stock_quantity + $new['stock'] - $new['was']),
                    'cost_price'     => $new['cost'],
                    'is_active'      => $new['active'],
                ]);
            }

            return "انحفظت أسعار وكميات {$product->name_ar}.";
        });
    }

    public function addSize(int $productId, ?int $grams, ?string $label, float $price, int $stock): string
    {
        $product = Product::with('category', 'variants')->find($productId) ?? $this->refuse('هالمنتج مو موجود.');
        [$ar] = $this->label($product->category, $grams, $label);
        if ($product->variants->contains(fn ($v) => ($grams !== null && $v->weight_grams === $grams) || $v->weight_label === $ar)) {
            $this->refuse("حجم {$ar} موجود من قبل بهالمنتج.");
        }
        $this->createSize($product, $grams, $label, $price, $stock, null);

        return "انضاف حجم {$ar} لـ {$product->name_ar}.";
    }

    public function show(int $productId, bool $visible): string
    {
        $product = Product::find($productId) ?? $this->refuse('هالمنتج مو موجود.');
        if ($visible && ! $product->variants()->where('is_active', true)->where('base_price', '>', 0)->exists()) {
            $this->refuse('ما في ولا حجم معروض بهالمنتج. فعّل حجم وسعره أول.');
        }
        $product->update(['is_active' => $visible]);

        return $visible ? "رجع {$product->name_ar} للموقع والتطبيق." : "انخفى {$product->name_ar} من الموقع والتطبيق.";
    }

    /** @param array<int, int> $add الحجم ← الكمية المضافة */
    public function refill(array $add): string
    {
        $add = array_filter($add, fn ($n) => $n > 0);
        if (! $add) {
            $this->refuse('اكتب كمية لحجم واحد على الأقل.');
        }
        DB::transaction(function () use ($add) {
            foreach (ProductVariant::whereKey(array_keys($add))->orderBy('id')->lockForUpdate()->get() as $variant) {
                $variant->increment('stock_quantity', $add[$variant->id]);
            }
        });

        return 'انضافت الكمية لـ ' . Arabic::count(count($add), 'حجم', 'حجمين', 'أحجام') . '.';
    }

    public function changePrices(float $percent, ?int $category, string $seen): string
    {
        return DB::transaction(function () use ($percent, $category, $seen) {
            $variants = $this->priced($category)->lockForUpdate()->get();
            if ($this->pricePreview($percent, $category)['seen'] !== $seen) {
                $this->refuse('في سعر تغيّر بعد المعاينة. شوف القائمة من جديد وأكّد.');
            }
            foreach ($variants as $variant) {
                $variant->update(['base_price' => $this->shifted((float) $variant->base_price, $percent)]);
            }

            return ($percent > 0 ? 'ارتفعت' : 'نزلت') . ' أسعار ' . Arabic::count($variants->count(), 'حجم', 'حجمين', 'أحجام') . ' بنسبة ' . abs($percent) . '%.';
        });
    }

    /**
     * منتج جديد مع أحجامه، أو تعديل معلومات منتج موجود.
     *
     * @param array{name_ar:string, name_en:string, category:int, pairs:array<string, list<array{label:string, text:string}>>, sizes?:list<array>} $data
     * @return int رقم المنتج
     */
    public function save(?int $id, array $data, ?UploadedFile $image, ?UploadedFile $detail): int
    {
        $old = [];
        $productId = DB::transaction(function () use ($id, $data, $image, $detail, &$old) {
            $product = $id === null ? new Product(['is_active' => true]) : (Product::find($id) ?? $this->refuse('هالمنتج مو موجود.'));
            $product->fill(['name_ar' => $data['name_ar'], 'name_en' => $data['name_en'], 'category_id' => $data['category']] + $data['pairs']);
            if ($id === null) {
                $product->slug = $this->slug($data['name_en']);
                $product->sort_order = 1 + (int) Product::where('category_id', $data['category'])->max('sort_order');
            }
            foreach (['image_url' => $image, 'detail_image_url' => $detail] as $column => $file) {
                if ($file) {
                    $old[] = $product->$column;
                    $product->$column = ProductImage::store($file);
                }
            }
            $product->save();
            $product->setRelation('category', Category::find($data['category']))->setRelation('variants', collect());
            foreach ($id === null ? $data['sizes'] : [] as $size) {
                $this->createSize($product, $size['grams'], $size['label'], $size['price'], $size['stock'], $size['cost']);
            }

            return $product->id;
        });
        array_map(ProductImage::forget(...), $old);

        return $productId;
    }

    private function createSize(Product $product, ?int $grams, ?string $label, float $price, int $stock, ?float $cost): void
    {
        [$ar, $en] = $this->label($product->category, $grams, $label);
        $sku = 'P' . $product->id . '-' . ($grams ?? 'X');
        while (ProductVariant::where('sku', $sku)->exists()) {
            $sku .= random_int(1, 9);
        }
        ProductVariant::create([
            'product_id' => $product->id, 'weight_label' => $ar, 'weight_label_en' => $en, 'weight_grams' => $grams, 'sku' => $sku,
            'base_price' => $price, 'stock_quantity' => $stock, 'cost_price' => $cost, 'is_active' => true,
        ]);
        // الأصغر أولاً
        foreach (ProductVariant::where('product_id', $product->id)->orderByRaw('weight_grams NULLS LAST')->orderBy('id')->get() as $i => $variant) {
            $variant->update(['sort_order' => $i + 1]);
        }
    }

    /** اسم الحجم بنفس شكل أحجام القسم: "٥٠٠ غرام" للعسل، و"500 غ" لمنتجات الخلية */
    private function label(?Category $category, ?int $grams, ?string $label): array
    {
        if ($grams === null) {
            return [$label ?: 'عبوة واحدة', $label ?: 'Single item'];
        }
        if ($category?->slug !== Category::HONEY) {
            return ["{$grams} غ", "{$grams} g"];
        }

        return [strtr((string) $grams, array_combine(range(0, 9), ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'])) . ' غرام' . ($grams === 1000 ? ' (كيلو)' : ''),
            $grams === 1000 ? '1 kg' : "{$grams} g"];
    }

    private function slug(string $name): string
    {
        $slug = $base = Str::slug($name) ?: 'product';
        for ($i = 2; Product::where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    private function priced(?int $category)
    {
        return ProductVariant::with('product')->where('is_active', true)->where('base_price', '>', 0)
            ->whereHas('product', fn ($q) => $q->when($category, fn ($q) => $q->where('category_id', $category)))->orderBy('product_id')->orderBy('sort_order')->orderBy('id');
    }

    /** لأقرب 5 ليرات مثل كل أسعار الموقع */
    private function shifted(float $price, float $percent): float
    {
        return max(5.0, round($price * (1 + $percent / 100) / 5) * 5);
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['product' => $message]);
    }
}
