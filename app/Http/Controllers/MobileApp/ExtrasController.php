<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppError;
use App\Services\MobileApp\AppId;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

/** أشياء تطلبها الشاشات المربوطة وليست جزءاً من الربط: ردود بسيطة حتى لا تظهر أخطاء */
class ExtrasController extends Controller
{
    public function wishlist(Request $request): JsonResponse
    {
        return response()->json(['productIds' => $this->wished($request)]);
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

    public function notifications(): JsonResponse
    {
        return response()->json(['notifications' => [], 'unreadCount' => 0, 'totalCount' => 0, 'nextCursor' => null]);
    }

    public function recentSearches(): JsonResponse
    {
        return response()->json(['items' => []]);
    }

    public function saveRecentSearch(Request $request): JsonResponse
    {
        return response()->json(['item' => ['id' => AppId::encode(1), 'query' => (string) $request->input('query'), 'searchedAt' => now()->toIso8601ZuluString()]], 201);
    }

    public function done(): Response
    {
        return response()->noContent();
    }

    public function notLinked(): never
    {
        throw new AppError('ENDPOINT_NOT_FOUND', 404);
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
