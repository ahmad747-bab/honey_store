<?php

namespace App\Services\MobileApp;

use App\Models\Offer;
use App\Models\User;
use App\Services\Store\Contracts\CatalogService;

/** العرض الملكي المخفي في التطبيق: نفس عرض الخلية بالموقع، ويُكشف بهزّ الموبايل */
class AppRoyal
{
    public function __construct(private readonly CatalogService $catalog, private readonly AppCatalog $products)
    {
    }

    public function status(?User $user): array
    {
        $secret = $this->secret($user);

        return [
            'available' => $secret !== null,
            'revealed'  => $secret['revealed'] ?? false,
            'endsAt'    => $secret === null ? null : Offer::whereKey($secret['offerId'])->first()?->ends_at?->toIso8601ZuluString(),
            'product'   => ($secret['revealed'] ?? false) ? $this->product($user, $secret['product']['slug']) : null,
        ];
    }

    public function reveal(?User $user): array
    {
        $secret = $this->secret($user) ?? throw new AppError('ROYAL_OFFER_ENDED', 404, __('هالعرض المخبّى خلص.'));
        $this->catalog->revealSecretOffer($secret['offerId']);

        return $this->status($user);
    }

    private function secret(?User $user): ?array
    {
        // الحساب التجاري سعره الخاص أوفر، فلا نعرض له عرضاً لا ينطبق عليه
        return $this->products->hasTradePrices($user) ? null : $this->catalog->secretOffer($user);
    }

    private function product(?User $user, string $slug): ?array
    {
        return $this->products->all($user)->where('view.family.slug', $slug)->where('available', true)
            ->sortByDesc(fn ($item) => $item['view']['offer']['percent'] ?? 0)->first()['view'] ?? null;
    }
}
