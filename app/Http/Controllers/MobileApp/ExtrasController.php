<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppCatalog;
use App\Services\MobileApp\AppError;
use App\Services\MobileApp\AppId;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

/** المفضلة وآخر عمليات البحث (تُحفظ في الكاش لكل مستخدم) */
class ExtrasController extends Controller
{
    public function wishlist(Request $request, AppCatalog $catalog): JsonResponse
    {
        $ids = $this->wished($request);
        $products = $catalog->all($request->user())->pluck('view')->keyBy('id');

        return response()->json([
            'productIds' => $ids,
            'products'   => collect($ids)->reverse()->map(fn ($id) => $products[$id] ?? null)->filter()->values(),
        ]);
    }

    public function wish(Request $request): JsonResponse
    {
        return $this->saveWishes($request, [...$this->wished($request), (string) $request->input('productId')]);
    }

    public function unwish(Request $request): JsonResponse
    {
        $id = (string) ($request->query('productId') ?? $request->input('productId'));

        return $this->saveWishes($request, array_diff($this->wished($request), [$id]));
    }

    public function recentSearches(Request $request): JsonResponse
    {
        return response()->json(['items' => $this->searches($request)]);
    }

    public function saveRecentSearch(Request $request): JsonResponse
    {
        $query = mb_substr(trim((string) $request->input('query')), 0, 100);
        $item = ['id' => AppId::encode(random_int(1, PHP_INT_MAX >> 16)), 'query' => $query, 'searchedAt' => now()->toIso8601ZuluString()];
        if ($query !== '') {
            $others = array_filter($this->searches($request), fn ($s) => mb_strtolower($s['query']) !== mb_strtolower($query));
            $this->saveSearches($request, [$item, ...$others]);
        }

        return response()->json(['item' => $item], 201);
    }

    public function forgetRecentSearch(Request $request, string $id): Response
    {
        $this->saveSearches($request, array_filter($this->searches($request), fn ($s) => $s['id'] !== $id));

        return response()->noContent();
    }

    public function clearRecentSearches(Request $request): Response
    {
        $this->saveSearches($request, []);

        return response()->noContent();
    }

    public function notLinked(): never
    {
        throw new AppError('ENDPOINT_NOT_FOUND', 404);
    }

    private function searches(Request $request): array
    {
        return Cache::get("mobile-app-searches:{$request->user()->id}", []);
    }

    private function saveSearches(Request $request, array $items): void
    {
        Cache::put("mobile-app-searches:{$request->user()->id}", array_slice(array_values($items), 0, 10), now()->addDays(90));
    }

    private function wished(Request $request): array
    {
        return Cache::get("mobile-app-wishlist:{$request->user()->id}", []);
    }

    private function saveWishes(Request $request, array $ids): JsonResponse
    {
        $ids = array_values(array_unique(array_filter($ids, fn ($id) => AppId::decode($id) > 0)));
        Cache::put("mobile-app-wishlist:{$request->user()->id}", $ids, now()->addDays(90));

        return response()->json(['productIds' => $ids]);
    }
}
