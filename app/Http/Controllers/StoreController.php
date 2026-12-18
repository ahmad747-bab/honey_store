<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\CatalogService;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * صفحات المتجر. البيانات من CatalogService (قاعدة البيانات حالياً، والـ API بعد الربط).
 */
class StoreController extends Controller
{
    public function __construct(private readonly CatalogService $catalog)
    {
    }

    public function home(): View
    {
        $counts = $this->catalog->categoryCounts();

        return view('welcome', [
            'honeyCount' => $counts['honey'],
            'hiveCount'  => $counts['hive'],
        ]);
    }

    public function honeyTypes(Request $request): View
    {
        return view('honey-types', [
            'products' => collect($this->catalog->productsFor(CatalogService::HONEY, $request->user())),
        ]);
    }

    public function beeProducts(Request $request): View
    {
        return view('bee-products', [
            'products' => collect($this->catalog->productsFor(CatalogService::HIVE_PRODUCTS, $request->user())),
        ]);
    }
}
