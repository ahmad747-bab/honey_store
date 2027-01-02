<?php

namespace App\Support;

use Carbon\CarbonInterface;

/** صيغ عربية مقروءة للعدد والوقت */
class Arabic
{
    /** وقت مختصر بتوقيت المتجر: اليوم 14:05، مبارح 09:30، 23 كانون الأول 22:21 */
    public static function time(?CarbonInterface $at): ?string
    {
        $at = $at?->copy()->timezone(config('store.timezone'))->locale('ar_SY');

        return $at === null ? null : match (true) {
            $at->isToday()     => 'اليوم ',
            $at->isYesterday() => 'مبارح ',
            default            => $at->translatedFormat('j F '),
        } . $at->format('H:i');
    }

    /** كم مضى: هلأ، منذ 5 دقائق، منذ يومين */
    public static function ago(?CarbonInterface $at): ?string
    {
        return $at?->diffInSeconds(now()) < 60 ? ($at ? 'هلأ' : null) : $at->copy()->locale('ar')->diffForHumans();
    }

    /** تاريخ بلا وقت: 23 كانون الأول 2026 */
    public static function date(?CarbonInterface $at): ?string
    {
        return $at?->copy()->timezone(config('store.timezone'))->locale('ar_SY')->translatedFormat('j F Y');
    }

    /** الأرقام العربية ٠-٩ إلى 0-9، للبحث والإدخال */
    public static function digits(string $text): string
    {
        return strtr($text, array_combine(['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'], range(0, 9)));
    }

    /** رابط واتساب مع رسالة جاهزة لرقم سوري 09xxxxxxxx أو دولي +964…، أو null لغيرهما */
    public static function whatsapp(?string $phone, string $text): ?string
    {
        $phone = preg_replace('/[\s-]/', '', (string) $phone);
        $number = match (1) {
            preg_match('/^09\d{8}$/', $phone)                      => '963' . substr($phone, 1),
            preg_match('/^(?:\+|00)([1-9]\d{8,14})$/', $phone, $m) => $m[1],
            default                                                => null,
        };

        return $number === null ? null : "https://wa.me/{$number}?text=" . rawurlencode($text);
    }

    /** وحدة التوريد: مرطبان واحد، مرطبانين، 5 مرطبانات، 100 مرطبان */
    public static function jars(int $n): string
    {
        return self::count($n, 'مرطبان', 'مرطبانين', 'مرطبانات');
    }

    /** العدد مع المعدود: طلب واحد، طلبين، 5 طلبات، 12 طلب */
    public static function count(int $n, string $one, string $two, string $few): string
    {
        $tail = $n % 100;

        return match (true) {
            $n === 1                   => $one . (str_ends_with($one, 'ة') ? ' واحدة' : ' واحد'),
            $n === 2                   => $two,
            $tail >= 3 && $tail <= 10  => number_format($n) . " {$few}",
            default                    => number_format($n) . " {$one}",
        };
    }
}
