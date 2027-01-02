<?php

namespace App\Services\Admin;

use Carbon\CarbonImmutable;

/**
 * تحليل مبيعات فترة (7 أو 30 يوماً): منحنى يومي، ومقارنة يوماً بيوم مع الفترة التي قبلها بنفس الطول.
 * المواضع نسب مئوية جاهزة للرسم: x من يمين المخطط (الأقدم) إلى يساره (اليوم)، وy من أسفله.
 */
class SalesTrend
{
    /** @param array<string, array{sales:float, orders:int}> $days مبيعات كل يوم، والمفتاح تاريخه */
    public static function read(array $days, CarbonImmutable $today, int $span): array
    {
        $points = [];
        foreach (range($span - 1, 0) as $i => $ago) {
            $day = $today->subDays($ago);
            $now = $days[$day->toDateString()] ?? ['sales' => 0.0, 'orders' => 0];
            $points[] = [
                'label' => $ago === 0 ? 'اليوم' : $day->locale('ar')->translatedFormat('l'),
                'date' => $day->format('j/n'), 'value' => $now['sales'], 'orders' => $now['orders'],
                'before' => $days[$day->subDays($span)->toDateString()]['sales'] ?? 0.0,
                'x' => round($i / ($span - 1) * 100, 3),
            ];
        }

        $values = array_column($points, 'value');
        $total = array_sum($values);
        $orders = array_sum(array_column($points, 'orders'));
        $before = array_sum(array_column($points, 'before'));
        $average = $total / $span;
        // خط المقارنة لا يُرسم إذا كان أعلى بكثير، حتى لا يسحق منحنى الفترة نفسها. أرقامه تبقى في الجدول
        $older = max(array_column($points, 'before'));
        $compare = $before > 0 && $older <= 4 * max($values);
        $max = max(max($values), $compare ? $older : 0);
        $step = self::step($max);
        $top = $step * max(1, (int) ceil($max / $step));
        $height = fn (float $value) => round($value / $top * 100, 3);

        return [
            'points' => array_map(fn ($p) => $p + ['y' => $height($p['value']), 'beforeY' => $height($p['before'])], $points),
            'total' => $total, 'orders' => $orders, 'before' => $before, 'compare' => $compare,
            'change' => $before > 0 ? (int) round(($total / $before - 1) * 100) : null,
            'average' => round($average), 'averageY' => $height($average),
            'basket' => $orders ? round($total / $orders) : null,   // قيمة الطلب الواحد وسطياً
            'best' => $total > 0 ? array_search(max($values), $values, true) : null,
            'ticks' => array_map(fn ($n) => ['label' => self::tick($n * $step, $top), 'y' => $height($n * $step)], range(0, (int) round($top / $step))),
        ];
    }

    /** خطوة مرتبة للمحور (1 أو 2 أو 2.5 أو 5 × قوة عشرة) تعطي أربع درجات تقريباً */
    private static function step(float $max): float
    {
        $rough = ($max > 0 ? $max : 1000) / 4;
        $power = 10 ** floor(log10($rough));

        return collect([1, 2, 2.5, 5, 10])->first(fn ($n) => $n * $power >= $rough) * $power;
    }

    private static function tick(float $value, float $top): string
    {
        [$unit, $name] = $top >= 1000000 ? [1000000, ' مليون'] : ($top >= 10000 ? [1000, ' ألف'] : [1, '']);

        return $value > 0 && $unit > 1 ? (float) number_format($value / $unit, 2, '.', '') . $name : number_format($value);
    }
}
