<?php

namespace App\Services\MobileApp;

/** تطبيق HoneyFlow يشترط أرقاماً بصيغة UUID، فنكتب رقمنا داخل UUID ثابت الشكل ونستخرجه منه */
final class AppId
{
    public static function encode(int $id): string
    {
        return sprintf('00000000-0000-4000-8000-%012x', $id);
    }

    public static function decode(mixed $uuid): int
    {
        return is_string($uuid) && preg_match('/^00000000-0000-4000-8000-([0-9a-f]{12})$/i', $uuid, $m) ? (int) hexdec($m[1]) : 0;
    }

    public static function money(float $amount): string
    {
        return number_format($amount, 2, '.', '');
    }

    /** التطبيق يعرض كل الأرقام بشكل واحد (1000 وليس ١٠٠٠) */
    public static function digits(string $text): string
    {
        return strtr($text, array_combine(mb_str_split('٠١٢٣٤٥٦٧٨٩'), range(0, 9)));
    }
}
