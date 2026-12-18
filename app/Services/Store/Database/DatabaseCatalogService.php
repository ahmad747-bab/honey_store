<?php

namespace App\Services\Store\Database;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Store\Contracts\CatalogService;

/**
 * الكتالوج من قاعدة البيانات المحلية (products + product_variants + tier_prices).
 */
class DatabaseCatalogService implements CatalogService
{
    public function productsFor(string $categorySlug, ?User $user = null): array
    {
        $user?->loadMissing('businessProfile');

        return Product::active()
            ->inCategory($categorySlug)
            ->with(['variants.tierPrices'])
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
                'variants'    => $product->variants->map(fn (ProductVariant $variant) => [
                    'id'        => $variant->id,
                    'labelAr'   => $variant->weight_label,
                    'labelEn'   => $variant->weight_label_en ?: $variant->weight_label,
                    'price'     => $variant->priceFor($user, 1),
                    'basePrice' => (float) $variant->base_price,
                    'stock'     => max(0, (int) $variant->stock_quantity),
                    'status'    => $variant->availabilityStatus(),
                    'image'     => $variant->image_url ? asset($variant->image_url) : null,
                ])->values()->all(),
            ])
            ->values()
            ->all();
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
            ->with(['category', 'variants'])
            ->orderBy('sort_order')
            ->get()
            ->map(fn (Product $product) => [
                'isHoney'        => $product->category?->slug === Category::HONEY,
                'categoryNameAr' => (string) $product->category?->name_ar,
                'nameAr'         => $product->name_ar,
                'nameEn'         => $product->name_en,
                'benefitsAr'     => $product->benefits_ar ?? [],
                'specsAr'        => $product->specs_ar ?? [],
                'variants'       => $product->variants->map(fn (ProductVariant $v) => [
                    'labelAr'   => $v->weight_label,
                    'grams'     => $v->weight_grams !== null ? (int) $v->weight_grams : null,
                    'basePrice' => (float) $v->base_price,
                    'status'    => $v->availabilityStatus(),
                ])->values()->all(),
            ])
            ->values()
            ->all();
    }
}
