<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\CatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\View\View;

/**
 * صفحات المتجر. البيانات من CatalogService (قاعدة البيانات حالياً، والـ API بعد الربط).
 */
class StoreController extends Controller
{
    public function __construct(private readonly CatalogService $catalog)
    {
    }

    public function home(Request $request): View
    {
        $counts = $this->catalog->categoryCounts();

        return view('welcome', [
            'honeyCount' => $counts['honey'],
            'hiveCount'  => $counts['hive'],
            'topOffer'   => ($offers = $this->withOffers($this->allProducts($request)))->first(),
            'offerCount' => $offers->count(),
            'offerBar'   => $this->offerBar($offers),
        ]);
    }

    /** صفحة العروض: المنتجات التي عليها عرض فعلاً لهذا الزبون، مع عدّاد لنهاية كل عرض */
    public function offers(Request $request): View
    {
        $products = $this->allProducts($request);

        return view('offers', [
            ...$this->offerSections($this->withOffers($products)),
            'secret'         => $this->secretOffer($request),
            'hasTradePrices' => $products->contains(fn ($p) => collect($p['variants'])->contains('priceSource', 'business')),
        ]);
    }

    /** مسح كود العبوة: يفتح بطاقة المنتج نفسها */
    public function scanned(Request $request, string $slug): RedirectResponse
    {
        $product = $this->allProducts($request)->firstWhere('slug', $slug) ?? abort(404);

        return redirect()->to($product['pageUrl']);
    }

    /** ملصقات جاهزة للطباعة: كود لكل منتج */
    public function labels(Request $request): View
    {
        return view('qr-labels', ['products' => $this->allProducts($request)]);
    }

    /** كسر الخلية: يكشف العرض السرّي لهذا الزبون ويرجّع محتواه */
    public function revealSecret(Request $request): JsonResponse
    {
        $secret = $this->secretOffer($request);
        if (! $secret) {
            return response()->json(['message' => app()->getLocale() === 'en' ? 'This hidden offer has ended.' : 'هالعرض المخبّى خلص.'], 404);
        }
        $this->catalog->revealSecretOffer($secret['offerId']);

        return response()->json([
            'html'    => view('partials.secret-offer-content', ['product' => $secret['product'], 'bare' => true])->render(),
            'image'   => $secret['product']['image'],
            'product' => $secret['product'],
        ]);
    }

    /** العرض السرّي بنفس تجهيز بطاقات العروض */
    private function secretOffer(Request $request): ?array
    {
        $secret = $this->catalog->secretOffer($request->user());
        if (! $secret) {
            return null;
        }
        $secret['product'] = $this->withOfferDetails($secret['product']
            + ['pageUrl' => $this->productUrl($secret['category'], $secret['product'])]);

        return $secret;
    }

    /** رابط يفتح بطاقة المنتج نفسه في صفحته */
    private function productUrl(string $category, array $product): string
    {
        return url($category === CatalogService::HONEY ? '/honey-types' : '/bee-products') . '#product-' . $product['slug'];
    }

    private function allProducts(Request $request): Collection
    {
        return collect([CatalogService::HONEY, CatalogService::HIVE_PRODUCTS])
            ->flatMap(fn ($category) => array_map(
                fn ($product) => $product + ['pageUrl' => $this->productUrl($category, $product)],
                $this->catalog->productsFor($category, $request->user())
            ))
            ->values();
    }

    /** الأعلى خصماً أولاً، وعند التساوي الأقرب للنهاية. الأحجام: المتوفرة التي عليها عرض، والأكثر توفيراً أولاً */
    private function withOffers(Collection $products): Collection
    {
        return $products
            ->filter(fn ($p) => $p['offer'] !== null)
            // العرض السرّي له مكانه الخاص (الخلية)، حتى بعد كشفه
            ->reject(fn ($p) => collect($p['variants'])->contains('offer.secret', true))
            ->map(fn ($p) => $this->withOfferDetails($p))
            ->sort(fn ($a, $b) => [$b['offer']['maxPercent'], $a['endsAt'] ?? '9999'] <=> [$a['offer']['maxPercent'], $b['endsAt'] ?? '9999'])
            ->values();
    }

    /**
     * أقسام صفحة العروض: الموسم (العروض ذات العنوان الواحد، مثل "عروض آخر السنة")، آخر فرصة (تنتهي خلال يومين)، والباقي.
     * بلا أي عنوان: أعلى خصم يأخذ لوحة الموسم وحده كـ"عرض مميّز".
     */
    private function offerSections(Collection $offers): array
    {
        $title = $offers->first(fn ($p) => $p['offer']['titleAr'])['offer']['titleAr'] ?? null;
        $season = $title ? $offers->filter(fn ($p) => $p['offer']['titleAr'] === $title) : $offers->take(1);
        [$ending, $ongoing] = $offers->diffKeys($season)
            ->partition(fn ($p) => $p['endsAt'] !== null && Carbon::parse($p['endsAt'])->lte(now()->addHours(48)));

        return [
            'offers'  => $offers,
            'season'  => $season->values(),
            'ending'  => $ending->sortBy('endsAt')->values(),
            'ongoing' => $ongoing->values(),
        ];
    }

    private function withOfferDetails(array $product): array
    {
        $variants = collect($product['variants'])->filter(fn ($v) => $v['offer'] !== null && $v['status'] === 'available')
            ->sortByDesc(fn ($v) => $v['basePrice'] - $v['price'])->values();
        $soonest = $variants->filter(fn ($v) => $v['offer']['endsAt'] !== null)->sortBy('offer.endsAt')->first();

        return $product + [
            'offerVariants' => $variants->all(),
            'endsAt'        => $soonest['offer']['endsAt'] ?? null,
            'startsAt'      => $soonest['offer']['startsAt'] ?? null,
        ];
    }

    public function honeyTypes(Request $request): View
    {
        return $this->categoryPage($request, 'honey-types', CatalogService::HONEY, CatalogService::HIVE_PRODUCTS);
    }

    public function beeProducts(Request $request): View
    {
        return $this->categoryPage($request, 'bee-products', CatalogService::HIVE_PRODUCTS, CatalogService::HONEY);
    }

    /** صفحة قسم واحد. القسم الآخر يُقرأ لشريط العروض فقط، لأنه يوصل لكل العروض */
    private function categoryPage(Request $request, string $view, string $category, string $other): View
    {
        $products = collect($this->catalog->productsFor($category, $request->user()));
        $rest = $this->catalog->productsFor($other, $request->user());

        return view($view, [
            'products' => $products,
            'offerBar' => $this->offerBar($this->withOffers($products->concat($rest))),
        ]);
    }

    /** الشريط الرفيع تحت الهيدر على الموبايل والتابلت: أعلى خصم شغّال لهذا الزبون، أو null بلا عروض */
    private function offerBar(Collection $offers): ?array
    {
        return $offers->isEmpty() ? null : [
            'percent' => $offers->first()['offer']['maxPercent'],
            'limited' => $offers->contains(fn ($p) => $p['endsAt'] !== null),
        ];
    }
}
