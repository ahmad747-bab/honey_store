<?php

namespace App\Services\Store\Database;

use App\Models\Category;
use App\Models\Offer;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Store\Contracts\CatalogService;
use App\Services\Store\SecretOffers;

/**
 * الكتالوج من قاعدة البيانات المحلية (products + product_variants + tier_prices).
 */
class DatabaseCatalogService implements CatalogService
{
    public function __construct(private readonly SecretOffers $secrets)
    {
    }

    public function productsFor(string $categorySlug, ?User $user = null): array
    {
        $user?->loadMissing('businessProfile');

        return Product::active()
            ->inCategory($categorySlug)
            ->with(['variants.tierPrices', 'runningOffers'])
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (Product $product) => [
                'id'          => $product->id,
                'slug'        => $product->slug,
                'nameAr'      => $product->name_ar,
                'nameEn'      => $product->name_en,
                'image'       => $product->image_url ? asset($product->image_url) : null,
                'detailImage' => $product->detail_image_url ? asset($product->detail_image_url) : null,
                'benefitsAr'  => $product->benefits_ar ?? [],
                'benefitsEn'  => $product->benefits_en ?? [],
                'specsAr'     => $product->specs_ar ?? [],
                'specsEn'     => $product->specs_en ?? [],
                'variants'    => $variants = $product->variants->map(function (ProductVariant $variant) use ($product, $user) {
                    $variant->setRelation('product', $product); // عروض المنتج محمّلة مسبقاً
                    $pricing = $variant->pricing($user, 1);

                    return [
                        'id'          => $variant->id,
                        'labelAr'     => $variant->weight_label,
                        'labelEn'     => $variant->weight_label_en ?: $variant->weight_label,
                        'grams'       => $variant->weight_grams !== null ? (int) $variant->weight_grams : null,
                        'price'       => $pricing['price'],
                        'basePrice'   => $pricing['basePrice'],
                        'priceSource' => $pricing['source'],
                        'offer'       => $pricing['offer'] ? $this->offerView($pricing['offer'], $pricing['basePrice']) : null,
                        'stock'       => max(0, (int) $variant->stock_quantity),
                        'status'      => $variant->availabilityStatus(),
                        'image'       => $variant->image_url ? asset($variant->image_url) : null,
                    ];
                })->values()->all(),
                'offer'       => $this->productOfferSummary($variants),
            ])
            ->values()
            ->all();
    }

    /** بيانات العرض للواجهة: النسبة، العنوان، وكم بقي على انتهائه */
    private function offerView(Offer $offer, float $basePrice): array
    {
        // أيام تقويمية بتوقيت المتجر: 0 = ينتهي اليوم، 1 = غداً...
        $tz = config('store.timezone', 'Asia/Damascus');
        $daysLeft = $offer->ends_at
            ? max(0, (int) now($tz)->startOfDay()->diffInDays($offer->ends_at->copy()->timezone($tz)->startOfDay()))
            : null;

        return [
            'id'       => $offer->id,
            'secret'   => $offer->is_secret,
            'percent'  => $offer->percentOff($basePrice),
            'titleAr'  => $offer->title_ar,
            'titleEn'  => $offer->title_en ?: $offer->title_ar,
            'startsAt' => $offer->starts_at?->toIso8601String(),
            'endsAt'   => $offer->ends_at?->toIso8601String(),
            'daysLeft' => $daysLeft,
            'endsAr'   => self::endsText($daysLeft, 'ar'),
            'endsEn'   => self::endsText($daysLeft, 'en'),
        ];
    }

    /** $days أيام تقويمية متبقية: "ينتهي اليوم / غداً / خلال يومين / خلال 5 أيام / خلال 12 يوماً" */
    public static function endsText(?int $days, string $lang): ?string
    {
        if ($days === null) {
            return null;
        }
        if ($lang === 'en') {
            return match (true) {
                $days <= 0 => 'Ends today',
                $days === 1 => 'Ends tomorrow',
                default => "Ends in {$days} days",
            };
        }

        return match (true) {
            $days <= 0 => 'ينتهي اليوم',
            $days === 1 => 'ينتهي غداً',
            $days === 2 => 'ينتهي خلال يومين',
            $days <= 10 => "ينتهي خلال {$days} أيام",
            default => "ينتهي خلال {$days} يوماً",
        };
    }

    /**
     * شارة العرض على بطاقة المنتج من الخارج: تظهر إذا كان عرضٌ مطبَّقاً فعلاً على حجم واحد على الأقل
     * (للحساب التجاري الذي سعره أفضل من العرض لا تظهر، لأن العرض لا يفيده).
     */
    private function productOfferSummary(array $variants): ?array
    {
        $withOffer = array_values(array_filter($variants, fn ($v) => $v['offer'] !== null && $v['status'] === 'available'));
        if (! $withOffer) {
            return null;
        }

        $first = $withOffer[0]['offer'];
        $days = array_filter(array_map(fn ($v) => $v['offer']['daysLeft'], $withOffer), fn ($d) => $d !== null);

        return [
            'maxPercent'  => max(array_map(fn ($v) => $v['offer']['percent'], $withOffer)),
            'allSizes'    => count($withOffer) === count(array_filter($variants, fn ($v) => $v['status'] === 'available')),
            'sizesAr'     => array_map(fn ($v) => $v['labelAr'], $withOffer),
            'sizesEn'     => array_map(fn ($v) => $v['labelEn'], $withOffer),
            'titleAr'     => $first['titleAr'],
            'titleEn'     => $first['titleEn'],
            'daysLeft'    => $days ? min($days) : null,
            'endsAr'      => self::endsText($days ? min($days) : null, 'ar'),
            'endsEn'      => self::endsText($days ? min($days) : null, 'en'),
        ];
    }

    public function secretOffer(?User $user = null): ?array
    {
        return $this->secrets->peek(function () use ($user) {
            if (! Offer::running()->where('is_secret', true)->exists()) {
                return null;
            }

            $best = null;
            foreach ([self::HONEY, self::HIVE_PRODUCTS] as $category) {
                foreach ($this->productsFor($category, $user) as $product) {
                    foreach ($product['variants'] as $variant) {
                        if ($variant['status'] === 'available' && ($variant['offer']['secret'] ?? false)
                            && $variant['offer']['percent'] > ($best['percent'] ?? 0)) {
                            $best = ['percent' => $variant['offer']['percent'], 'offerId' => $variant['offer']['id'], 'category' => $category, 'product' => $product];
                        }
                    }
                }
            }

            return $best ? [
                'offerId'  => $best['offerId'],
                'revealed' => in_array($best['offerId'], $this->secrets->revealedIds(), true),
                'category' => $best['category'],
                'product'  => $best['product'],
            ] : null;
        });
    }

    public function revealSecretOffer(int $offerId): void
    {
        $this->secrets->reveal($offerId);
    }

    public function categoryCounts(): array
    {
        $counts = Product::active()
            ->join('categories', 'categories.id', '=', 'products.category_id')
            ->selectRaw('categories.slug, count(*) as total')
            ->groupBy('categories.slug')
            ->pluck('total', 'slug');

        return [
            'honey' => (int) ($counts[Category::HONEY] ?? 0),
            'hive'  => (int) ($counts[Category::HIVE_PRODUCTS] ?? 0),
        ];
    }

    public function publicCatalog(): array
    {
        return Product::active()
            ->with(['category', 'variants', 'runningOffers'])
            ->orderBy('sort_order')
            ->get()
            ->map(fn (Product $product) => [
                'slug'           => $product->slug,
                'isHoney'        => $product->category?->slug === Category::HONEY,
                'categoryNameAr' => (string) $product->category?->name_ar,
                'nameAr'         => $product->name_ar,
                'nameEn'         => $product->name_en,
                'benefitsAr'     => $product->benefits_ar ?? [],
                'specsAr'        => $product->specs_ar ?? [],
                'variants'       => $product->variants->map(function (ProductVariant $v) use ($product) {
                    $v->setRelation('product', $product);
                    $pricing = $v->pricing(null, 1); // سعر الزبون العادي (مع العرض إن وُجد)

                    return [
                        'labelAr'    => $v->weight_label,
                        'grams'      => $v->weight_grams !== null ? (int) $v->weight_grams : null,
                        'basePrice'  => (float) $v->base_price,
                        'offerPrice' => $pricing['source'] === 'offer' ? $pricing['price'] : null,
                        'offerEnds'  => $pricing['offer']?->ends_at?->timezone(config('store.timezone', 'Asia/Damascus'))->format('Y-m-d'),
                        'status'     => $v->availabilityStatus(),
                    ];
                })->values()->all(),
            ])
            ->values()
            ->all();
    }
}
