<?php

namespace App\Services\Delivery;

use App\Models\Delivery;
use App\Models\Order;
use Illuminate\Support\Carbon;

/**
 * «ما قدرت سلّم»: الأسباب وما يُقال للزبون عن كل سبب.
 * الطلب يبقى مفتوحاً ومع المندوب حتى يجرّب من جديد أو يقرر المتجر (مندوب آخر أو إلغاء).
 */
class FailedDelivery
{
    /** السبب ← [كما يراه المندوب والمتجر، بالإنكليزية، ما يقرؤه الزبون بالعربية، بالإنكليزية] */
    public const REASONS = [
        'no_answer'     => ['الزبون ما عم يرد', 'The customer is not answering', 'اتصل بك المندوب ولم يصله رد. سنتواصل معك لنحدد موعداً جديداً.', 'The courier called and got no answer. We will contact you to set a new time.'],
        'not_home'      => ['ما في حدا بالعنوان', 'Nobody is at the address', 'لم يجد المندوب أحداً في العنوان. سنتواصل معك لنحدد موعداً جديداً.', 'The courier found nobody at the address. We will contact you to set a new time.'],
        'wrong_address' => ['ما لقيت العنوان', 'I could not find the address', 'لم يجد المندوب العنوان. سنتواصل معك لنتأكد منه.', 'The courier could not find the address. We will contact you to check it.'],
        'later'         => ['الزبون بدو ياه بوقت تاني', 'The customer wants it another time', 'سنتواصل معك لنحدد الموعد المناسب لك.', 'We will contact you to set a time that suits you.'],
        'refused'       => ['الزبون ما بدو يستلمه', 'The customer does not want it', 'سنتواصل معك بخصوص هذا الطلب.', 'We will contact you about this order.'],
    ];

    /** @return ?array{key:string, ar:string, en:string, note:?string, at:Carbon, customer:array{ar:string, en:string}} null = التوصيل ماشي عادي */
    public static function of(?Delivery $delivery, ?Order $order): ?array
    {
        if ($order?->order_status !== 'out_for_delivery' || $delivery?->delivery_status !== 'failed' || ! isset(self::REASONS[$delivery->failed_reason])) {
            return null;
        }
        [$ar, $en, $tellAr, $tellEn] = self::REASONS[$delivery->failed_reason];

        return ['key' => $delivery->failed_reason, 'ar' => $ar, 'en' => $en, 'note' => $delivery->failed_note, 'at' => $delivery->failed_at, 'customer' => ['ar' => $tellAr, 'en' => $tellEn]];
    }
}
