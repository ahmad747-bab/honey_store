<?php

namespace App\Services\Store;

use RuntimeException;

/** المجموع الذي رآه الزبون لم يعد صحيحاً: تغيّر سعر منتج أو رسوم التوصيل. لا يُنشأ الطلب قبل أن يوافق على الجديد */
class PriceChanged extends RuntimeException
{
    /** @param array<int, array{price: float, base: float}> $prices السعر الحالي لكل عبوة في السلة */
    public function __construct(public readonly float $total, public readonly array $prices, public readonly ?float $deliveryFee)
    {
        parent::__construct('PRICE_CHANGED');
    }
}
