<?php

namespace App\Support;

/** الروابط الخاصة التي تُرسل بواتساب (المورد، المندوب، تتبّع الزبون): على عنوان الإنترنت إن كان مضبوطاً */
class PublicLink
{
    public static function to(string $route, string $token): string
    {
        $public = config('store.public_url');

        return $public ? $public . route($route, $token, false) : route($route, $token);
    }

    /** نفق ngrok المجاني يعرض صفحة إنكليزية قبل الموقع أول مرة */
    public static function visitNote(): string
    {
        return self::tunnel() ? "\n(إذا طلعتلك صفحة إنكليزي اكبس Visit Site)" : '';
    }

    /** هل يفتح الرابط الآن على جوال غيرنا؟ النفق يعمل على هذا الجهاز ولوحته على المنفذ 4040 */
    public static function online(): bool
    {
        if (! self::tunnel()) {
            return (bool) config('store.public_url') || ! in_array(request()->getHost(), ['127.0.0.1', 'localhost'], true);
        }
        $open = @fsockopen('127.0.0.1', 4040, $code, $error, 0.2);

        return $open && fclose($open);
    }

    /** رسالة واتساب جاهزة. بلا رقم صالح يفتح واتساب ويختار الأدمن الشخص من جهات اتصاله */
    public static function whatsapp(?string $phone, string $text): string
    {
        return Arabic::whatsapp($phone, $text) ?? 'https://wa.me/?text=' . rawurlencode($text);
    }

    private static function tunnel(): bool
    {
        return str_contains((string) config('store.public_url'), '.ngrok');
    }
}
