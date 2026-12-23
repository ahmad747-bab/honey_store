<?php

namespace App\Services\Store;

use Illuminate\Support\Facades\Cache;

/**
 * العروض السرّية التي كشفها هذا الزبون (محفوظة في جلسته، أو باسم جهازه إذا كان يستعمل التطبيق).
 * Offer::running() يستثني أي عرض سرّي غير مكشوف، فينطبق ذلك على الصفحات والسلة والطلب والمساعد معاً.
 */
class SecretOffers
{
    private const KEY = 'revealed_offers';

    private bool $showAll = false;

    /** @return list<int> */
    public function revealedIds(): array
    {
        $device = $this->device();

        return array_map('intval', (array) ($device ? Cache::get($device, []) : session()->get(self::KEY, [])));
    }

    public function reveal(int $offerId): void
    {
        $ids = array_values(array_unique([...$this->revealedIds(), $offerId]));
        $device = $this->device();
        $device ? Cache::put($device, $ids, now()->addDay()) : session()->put(self::KEY, $ids);
    }

    /** التطبيق بلا جلسة، فيعرّف جهازه بالترويسة X-App-Device */
    private function device(): ?string
    {
        $id = (string) request()->header('X-App-Device');

        return $id !== '' && request()->is('app/api/*') ? self::KEY . ':' . sha1($id) : null;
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
