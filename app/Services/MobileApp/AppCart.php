<?php

namespace App\Services\MobileApp;

use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * سلة تطبيق HoneyFlow: التطبيق يحفظها على السيرفر، فنخزّن الكميات فقط (في الكاش) والسعر يُقرأ دائماً من الكتالوج.
 * snapshot = السعر وقت الإضافة، ليعرف التطبيق إن تغيّر.
 */
class AppCart
{
    public function __construct(private readonly AppCatalog $catalog, private readonly AppHive $hive)
    {
    }

    /** @return array<int, array{qty:int, snapshot:float}> */
    public function lines(User $user): array
    {
        return Cache::get($this->key($user), []);
    }

    public function save(User $user, array $lines): void
    {
        Cache::put($this->key($user), $lines, now()->addDays(30));
    }

    public function clear(User $user): void
    {
        Cache::forget($this->key($user));
    }

    /** @param bool $increase إضافة على الموجود (زر أضف) أو تحديد الكمية */
    public function put(User $user, int $variantId, int $quantity, bool $increase, bool $acceptPrice = false): array
    {
        $item = $this->catalog->all($user)->get($variantId);
        if (! $item || ! $item['available']) {
            throw new AppError($item ? 'OUT_OF_STOCK' : 'PRODUCT_UNAVAILABLE');
        }

        $lines = $this->lines($user);
        $existed = isset($lines[$variantId]);
        if (! $increase && ! $existed) {
            throw new AppError('CART_ITEM_NOT_FOUND', 404);
        }

        $quantity += $increase ? ($lines[$variantId]['qty'] ?? 0) : 0;
        if ($quantity > $item['stock']) {
            throw new AppError('INSUFFICIENT_STOCK');
        }

        $lines[$variantId] = [
            'qty'      => $quantity,
            'snapshot' => $increase || $acceptPrice ? $item['price'] : $lines[$variantId]['snapshot'],
        ];
        $this->save($user, $lines);

        $result = $this->result($user, $lines);

        return [
            'item'      => collect($result['items'])->firstWhere('productId', AppId::encode($variantId)),
            'itemCount' => $result['itemCount'],
            'action'    => $existed ? 'increased' : 'added',
        ];
    }

    public function remove(User $user, int $variantId): void
    {
        $lines = $this->lines($user);
        unset($lines[$variantId]);
        $this->save($user, $lines);
    }

    /** السلة كاملة بشكل CartResult */
    public function result(?User $user, array $lines): array
    {
        $catalog = $this->catalog->all($user);
        $entries = [];
        $total = 0.0;

        foreach ($lines as $variantId => $line) {
            $item = $catalog->get($variantId);
            if (! $item) {
                continue; // منتج أُزيل من المتجر
            }

            $view = $item['view'];
            $changed = $line['snapshot'] !== null && abs($line['snapshot'] - $item['price']) > 0.001;
            $issues = array_keys(array_filter([
                'OUT_OF_STOCK'       => ! $item['available'],
                'INSUFFICIENT_STOCK' => $item['available'] && $line['qty'] > $item['stock'],
                'PRICE_CHANGED'      => $changed,
            ]));
            $total += $item['price'] * $line['qty'];

            $entries[] = [
                'productId'     => $view['id'],
                ...collect($view)->only(['slug', 'nameAr', 'nameEn', 'descriptionAr', 'descriptionEn', 'isSample', 'weight', 'weightUnit', 'availability'])->all(),
                'imageRef'      => $view['images'][0]['imageRef'] ?? null,
                'quantity'      => $line['qty'],
                'unitPriceSyp'  => AppId::money($item['price']),
                // السعر قبل العرض، ليحسب التطبيق "كم وفّرت"
                'originalPriceSyp' => isset($view['offer']['originalPrice']) ? AppId::money($view['offer']['originalPrice']) : null,
                'lineTotalSyp'  => AppId::money($item['price'] * $line['qty']),
                'priceChanged'  => $changed,
                'canIncrease'   => $item['available'] && $line['qty'] < $item['stock'],
                'issueCodes'    => $issues,
            ];
        }

        // مكافأة "خليتي" الجاهزة تُحسب لحالها على الطلب القادم
        $reward = $entries === [] ? null : $this->hive->ready($user);
        $discount = $reward?->discountOn($total) ?? 0.0;

        return [
            'items'             => $entries,
            'itemCount'         => array_sum(array_column($entries, 'quantity')),
            'currencyCode'      => 'SYP',
            'subtotalSyp'       => AppId::money($total),
            'discountSyp'       => AppId::money($discount),
            'hiveReward'        => $reward ? ['id' => AppId::encode($reward->id), 'percent' => $reward->percent] : null,
            'deliveryFeeSyp'    => null,
            'totalSyp'          => AppId::money($total - $discount),
            'checkoutAvailable' => $user !== null && $entries !== [] && array_merge(...array_column($entries, 'issueCodes')) === [],
        ];
    }

    private function key(User $user): string
    {
        return "mobile-app-cart:{$user->id}";
    }
}
