<?php

namespace App\Services\MobileApp;

use App\Models\User;
use App\Services\Store\Contracts\CatalogService;
use Illuminate\Support\Collection;

/**
 * كتالوج الموقع بشكل تطبيق HoneyFlow: كل حجم سطر مستقل، والأحجام يجمعها family = منتجنا.
 * القوائم تعرض بطاقة واحدة لكل منتج، والأحجام أزرار داخل صفحته (family()).
 * الأسعار والعروض والمخزون من CatalogService نفسه، فلا يوجد حساب ثانٍ هنا.
 */
class AppCatalog
{
    private const CATEGORIES = [
        CatalogService::HONEY         => ['nameAr' => 'أنواع العسل', 'nameEn' => 'Honey types'],
        CatalogService::HIVE_PRODUCTS => ['nameAr' => 'منتجات الخلية', 'nameEn' => 'Hive products'],
    ];

    public function __construct(private readonly CatalogService $catalog)
    {
    }

    /** @return Collection<int, array{price:float, stock:int, available:bool, view:array}> بمفتاح رقم الحجم */
    public function all(?User $user): Collection
    {
        $trade = $this->hasTradePrices($user);
        $items = collect();

        foreach (self::CATEGORIES as $category => $names) {
            foreach ($this->catalog->productsFor($category, $user) as $index => $product) {
                $variants = collect($product['variants'])->where('status', '!=', 'unavailable')->sortByDesc('grams')->values();
                foreach ($variants as $variant) {
                    $items[$variant['id']] = [
                        'price'     => (float) $variant['price'],
                        'stock'     => $variant['stock'],
                        'available' => $variant['status'] === 'available',
                        'view'      => $this->view($product, $variant, ['slug' => $category] + $names, $trade, $index < 6),
                    ];
                }
            }
        }

        return $items;
    }

    public function categories(): array
    {
        $items = $this->all(null);

        return collect(self::CATEGORIES)->map(function ($names, $slug) use ($items) {
            $own = $items->where('view.category.slug', $slug);

            return [
                'id'            => AppId::encode(array_search($slug, array_keys(self::CATEGORIES), true) + 1),
                'slug'          => $slug,
                ...$names,
                'descriptionAr' => null,
                'descriptionEn' => null,
                'iconKey'       => null,
                'imageRef'      => $own->first()['view']['images'][0]['imageRef'] ?? null,
                'imageAltAr'    => $names['nameAr'],
                'imageAltEn'    => $names['nameEn'],
                'sortOrder'     => array_search($slug, array_keys(self::CATEGORIES), true),
                'productCount'  => $own->unique('view.family.slug')->count(),
            ];
        })->values()->all();
    }

    /** منتج واحد مع كل أحجامه (أزرار الأحجام)، أو null */
    public function family(?User $user, string $slug): ?array
    {
        $variants = $this->all($user)->where('view.family.slug', $slug)->pluck('view')->values();

        return $variants->isEmpty() ? null : $variants[0]['family'] + ['category' => $variants[0]['category'], 'variants' => $variants->all()];
    }

    /** بطاقة واحدة لكل منتج: أول حجم متوفر حسب الترتيب المطلوب */
    public function cards(Collection $items): Collection
    {
        return $items->groupBy('view.family.slug')->map(fn ($sizes) => $sizes->firstWhere('available', true) ?? $sizes->first())->values();
    }

    /** البحث والفلترة والترتيب بنفس أسماء معاملات التطبيق (النتيجة أحجام، و cards() تجمعها) */
    public function search(?User $user, array $filters): Collection
    {
        $q = $this->plain((string) ($filters['q'] ?? ''));
        $grams = isset($filters['weight']) ? (float) $filters['weight'] * (($filters['weightUnit'] ?? 'g') === 'kg' ? 1000 : 1) : null;
        $locale = ($filters['locale'] ?? 'ar') === 'en' ? 'nameEn' : 'nameAr';

        $items = $this->all($user)
            ->when($filters['category'] ?? null, fn ($c, $slug) => $c->where('view.category.slug', $slug))
            ->when($q !== '', fn ($c) => $c->filter(fn ($i) => str_contains($this->plain($i['view']['nameAr'] . ' ' . $i['view']['nameEn']), $q)))
            ->when(isset($filters['minPrice']), fn ($c) => $c->where('price', '>=', (float) $filters['minPrice']))
            ->when(isset($filters['maxPrice']), fn ($c) => $c->where('price', '<=', (float) $filters['maxPrice']))
            ->when($grams !== null, fn ($c) => $c->filter(fn ($i) => $i['view']['weight'] !== null && $i['view']['weight'] * ($i['view']['weightUnit'] === 'kg' ? 1000 : 1) == $grams))
            ->when(filter_var($filters['featuredOnly'] ?? false, FILTER_VALIDATE_BOOL), fn ($c) => $c->where('view.featured', true));

        $items = match ($filters['availability'] ?? 'all') {
            'available'   => $items->where('available', true),
            'unavailable' => $items->where('available', false),
            default       => $items,
        };

        return match ($filters['sortBy'] ?? 'catalog') {
            'price_asc'  => $items->sortBy('price'),
            'price_desc' => $items->sortByDesc('price'),
            'name_asc'   => $items->sortBy("view.{$locale}"),
            'popular'    => $items->sortByDesc('view.popular'),
            default      => $items,
        };
    }

    public function hasTradePrices(?User $user): bool
    {
        $user?->loadMissing('businessProfile');

        return (bool) $user?->businessProfile?->hasTradePrices();
    }

    private function view(array $product, array $variant, array $category, bool $trade, bool $popular): array
    {
        [$weight, $unit] = $this->weight($variant);
        $images = collect([$variant['image'], $product['image'], $product['detailImage']])->filter()->unique()->values();

        return [
            'id'            => AppId::encode($variant['id']),
            'slug'          => $product['slug'] . '--' . $variant['id'],
            'category'      => $category,
            'family'        => ['slug' => $product['slug'], 'nameAr' => $product['nameAr'], 'nameEn' => $product['nameEn']],
            // أرقام الأحجام بنفس شكل أرقام الأسعار في التطبيق
            'sizeLabelAr'   => AppId::digits($variant['labelAr']),
            'sizeLabelEn'   => $variant['labelEn'],
            'nameAr'        => $product['nameAr'],
            'nameEn'        => $product['nameEn'],
            'descriptionAr' => $this->description($product, 'Ar'),
            'descriptionEn' => $this->description($product, 'En'),
            'benefitsAr'    => $this->content($product['benefitsAr']),
            'benefitsEn'    => $this->content($product['benefitsEn']),
            'specsAr'       => $this->content($product['specsAr']),
            'specsEn'       => $this->content($product['specsEn']),
            'isSample'      => false,
            'weight'        => $weight,
            'weightUnit'    => $unit,
            'originAr'      => null,
            'originEn'      => null,
            // الزبون العادي يرى سعره بعد العرض. الصيدلي/التاجر المعتمد: سعره في professionalPrice
            'retailPrice'   => $trade ? (float) $variant['basePrice'] : (float) $variant['price'],
            ...($trade ? ['professionalPrice' => (float) $variant['price']] : []),
            // العرض كبيانات (عد تنازلي وسعر قديم)، وليس فقط كنص في الوصف
            'offer'         => $variant['offer'] === null || $trade ? null : [
                'percent'       => (int) $variant['offer']['percent'],
                'titleAr'       => $variant['offer']['titleAr'] ?: null,
                'titleEn'       => $variant['offer']['titleEn'] ?: null,
                'endsAt'        => $variant['offer']['endsAt'],
                'originalPrice' => (float) $variant['basePrice'],
            ],
            'priceCurrency' => 'SYP',
            'availability'  => $variant['status'] === 'available' ? 'available' : 'unavailable',
            'canPurchase'   => $variant['status'] === 'available',
            'featured'      => $variant['offer'] !== null,
            'popular'       => $popular,
            'images'        => $images->map(fn ($url, $i) => [
                'id'        => AppId::encode($variant['id'] * 10 + $i),
                'imageRef'  => $url,
                'altAr'     => $product['nameAr'],
                'altEn'     => $product['nameEn'],
                'isPrimary' => $i === 0,
                'sortOrder' => $i,
            ])->all(),
        ];
    }

    /** سطرا الوصف في بطاقة المنتج: فوائده (العرض له حقله الخاص) */
    private function description(array $product, string $lang): string
    {
        $lines = [];
        foreach ($product["benefits{$lang}"] as $benefit) {
            $lines[] = trim(($benefit['label'] !== '' ? $benefit['label'] . ': ' : '') . $benefit['text']);
        }

        return trim(implode("\n", array_filter($lines)));
    }

    /** @return ?array<int, array{label:string, text:string}> */
    private function content(array $rows): ?array
    {
        return $rows === [] ? null : array_map(fn ($r) => ['label' => (string) ($r['label'] ?? ''), 'text' => (string) ($r['text'] ?? '')], array_values($rows));
    }

    /** @return array{0: float|int|null, 1: string} الوزن null للعبوة التي لا وزن لها */
    private function weight(array $variant): array
    {
        $grams = $variant['grams'];
        if ($grams === null) {
            return [null, 'g'];
        }

        return $grams >= 1000 ? [$grams / 1000, 'kg'] : [$grams, 'g'];
    }

    private function plain(string $text): string
    {
        return trim(str_replace(['أ', 'إ', 'آ', 'ة', 'ى'], ['ا', 'ا', 'ا', 'ه', 'ي'], mb_strtolower($text)));
    }
}
