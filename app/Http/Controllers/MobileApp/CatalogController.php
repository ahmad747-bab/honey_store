<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppCatalog;
use App\Services\MobileApp\AppError;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** منتجات الموقع بشكل تطبيق HoneyFlow. الدخول اختياري: مع توكن صيدلي/تاجر تظهر أسعاره */
class CatalogController extends Controller
{
    public function __construct(private readonly AppCatalog $catalog)
    {
    }

    public function categories(): JsonResponse
    {
        return response()->json(['items' => $this->catalog->categories()]);
    }

    public function filterOptions(Request $request): JsonResponse
    {
        $items = $this->catalog->search(auth('sanctum')->user(), $request->only(['q', 'category']));

        return response()->json([
            'packageSizes' => $items->whereNotNull('view.weight')->map(fn ($i) => ['weight' => $i['view']['weight'], 'weightUnit' => $i['view']['weightUnit']])
                ->unique()->sortBy(fn ($s) => $s['weight'] * ($s['weightUnit'] === 'kg' ? 1000 : 1))->values(),
            'priceRange'   => $items->isEmpty() ? null : ['min' => $items->min('price'), 'max' => $items->max('price')],
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $items = $this->catalog->cards($this->catalog->search(auth('sanctum')->user(), array_filter($request->query(), is_scalar(...))));
        $offset = max(0, (int) $request->query('cursor', '0'));
        $limit = max(1, min(100, (int) $request->query('limit', '20')));
        $more = $items->count() > $offset + $limit;

        return response()->json([
            'items'      => $items->slice($offset, $limit)->pluck('view')->values(),
            'nextCursor' => $more ? (string) ($offset + $limit) : null,
            'hasMore'    => $more,
            'totalCount' => $items->count(),
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $item = preg_match('/--(\d+)$/', $slug, $m) ? $this->catalog->all(auth('sanctum')->user())->get((int) $m[1]) : null;

        return response()->json(['product' => $item['view'] ?? throw new AppError('PRODUCT_NOT_FOUND', 404)]);
    }

    public function family(string $slug): JsonResponse
    {
        return response()->json(['family' => $this->catalog->family(auth('sanctum')->user(), $slug) ?? throw new AppError('PRODUCT_FAMILY_NOT_FOUND', 404)]);
    }
}
