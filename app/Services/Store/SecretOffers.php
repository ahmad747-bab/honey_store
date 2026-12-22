<?php

namespace App\Services\Store;

/**
 * العروض السرّية التي كشفها هذا الزبون (محفوظة في جلسته).
 * Offer::running() يستثني أي عرض سرّي غير مكشوف، فينطبق ذلك على الصفحات والسلة والطلب والمساعد معاً.
 */
class SecretOffers
{
    private const KEY = 'revealed_offers';

    private bool $showAll = false;

    /** @return list<int> */
    public function revealedIds(): array
    {
        return array_map('intval', (array) session()->get(self::KEY, []));
    }

    public function reveal(int $offerId): void
    {
        session()->put(self::KEY, array_values(array_unique([...$this->revealedIds(), $offerId])));
    }

    public function showsAll(): bool
    {
        return $this->showAll;
    }

    /** تنفيذ شيء كأن كل العروض السرّية مكشوفة (لتجهيز محتوى الخلية قبل كسرها) */
    public function peek(callable $callback): mixed
    {
        $this->showAll = true;
        try {
            return $callback();
        } finally {
            $this->showAll = false;
        }
    }
}
