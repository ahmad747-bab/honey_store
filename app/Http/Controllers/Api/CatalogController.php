<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Store\Contracts\CatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * المنتجات للتطبيق: نفس بيانات صفحات الموقع (الأحجام، الأسعار، العروض، المخزون).
 * الدخول اختياري: مع توكن صيدلي/تاجر معتمد تظهر أسعاره التجارية.
 */
class CatalogController extends Controller
{
    private const CATEGORIES = [CatalogService::HONEY, CatalogService::HIVE_PRODUCTS];

    public function __construct(private readonly CatalogService $catalog)
    {
    }

    public function products(Request $request): JsonResponse
    {
        $request->validate([
            'category' => ['nullable', 'in:all,' . implode(',', self::CATEGORIES)],
        ]);

        // توكن اختياري: بدون توكن = أسعار الزبون العادي
        $user = auth('sanctum')->user();
        $wanted = $request->query('category', 'all');
        $categories = $wanted === 'all' ? self::CATEGORIES : [$wanted];

        $products = [];
        foreach ($categories as $category) {
            foreach ($this->catalog->productsFor($category, $user) as $product) {
                $products[] = ['category' => $category] + $product;
            }
        }

        return response()->json([
            'currency' => config('store.currency'),
            'products' => $products,
        ]);
    }
}
