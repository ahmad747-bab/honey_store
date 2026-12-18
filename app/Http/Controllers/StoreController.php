<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\View\View;

/**
 * صفحات المتجر: تقرأ المنتجات والأسعار والمخزون من قاعدة البيانات.
 */
class StoreController extends Controller
{
    public function home(): View
    {
        $counts = Product::active()
            ->join('categories', 'categories.id', '=', 'products.category_id')
            ->selectRaw('categories.slug, count(*) as total')
            ->groupBy('categories.slug')
            ->pluck('total', 'slug');

        return view('welcome', [
            'honeyCount' => (int) ($counts[Category::HONEY] ?? 0),
            'hiveCount'  => (int) ($counts[Category::HIVE_PRODUCTS] ?? 0),
        ]);
    }

    public function honeyTypes(Request $request): View
    {
        return view('honey-types', [
            'products' => $this->catalog(Category::HONEY, $request->user()),
        ]);
    }

    public function beeProducts(Request $request): View
    {
        return view('bee-products', [
            'products' => $this->catalog(Category::HIVE_PRODUCTS, $request->user()),
        ]);
    }

    /**
     * منتجات فئة معيّنة بصيغة جاهزة للواجهة (Blade + Alpine).
     * السعر المعروض هو سعر هذا المستخدم (يشمل خصم الحساب التجاري المعتمد).
     */
    private function catalog(string $categorySlug, ?User $user): Collection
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
            ->values();
    }
}
