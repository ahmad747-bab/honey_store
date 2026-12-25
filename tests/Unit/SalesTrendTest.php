<?php

namespace Tests\Unit;

use App\Services\Admin\SalesTrend;
use Carbon\CarbonImmutable;
use Tests\TestCase;

class SalesTrendTest extends TestCase
{
    private function read(array $sales, int $span = 7): array
    {
        $today = CarbonImmutable::parse('2026-12-25');
        $days = [];
        foreach ($sales as $ago => [$value, $orders]) {
            $days[$today->subDays($ago)->toDateString()] = ['sales' => (float) $value, 'orders' => $orders];
        }

        return SalesTrend::read($days, $today, $span);
    }

    public function test_period_is_summed_and_compared_with_the_one_before(): void
    {
        // 0 = اليوم، و7 وما بعد = الأسبوع الذي قبله
        $trend = $this->read([0 => [9000, 3], 2 => [26000, 4], 6 => [7000, 3], 7 => [20000, 2], 13 => [15000, 1], 14 => [99999, 9]]);

        $this->assertEquals([42000, 10, 35000, 20], [$trend['total'], $trend['orders'], $trend['before'], $trend['change']]);
        $this->assertEquals([6000, 4200, 4], [$trend['average'], $trend['basket'], $trend['best']]);
        $this->assertSame(['اليوم', '25/12'], [$trend['points'][6]['label'], $trend['points'][6]['date']]);
        $this->assertEquals([15000, 20000], [$trend['points'][0]['before'], $trend['points'][6]['before']]);
    }

    public function test_axis_has_clean_steps_and_holds_both_lines(): void
    {
        $trend = $this->read([1 => [28940, 2], 8 => [41000, 2]]);
        $this->assertSame(['0', '20 ألف', '40 ألف', '60 ألف'], array_column($trend['ticks'], 'label'));
        $this->assertEquals([0.0, 100.0], [$trend['points'][0]['x'], $trend['points'][6]['x']]);
        $this->assertLessThanOrEqual(100, max(array_column($trend['points'], 'beforeY')));
        $this->assertSame(['0', '1,000', '2,000', '3,000', '4,000'], array_column($this->read([0 => [3300, 1]])['ticks'], 'label'));
    }

    /** أسبوع سابق أكبر بكثير: لا يُرسم فلا يسحق منحنى هذا الأسبوع، والنسبة تبقى محسوبة */
    public function test_a_huge_period_before_does_not_flatten_the_line(): void
    {
        $trend = $this->read([1 => [9000, 1], 7 => [2300000, 5]]);
        $this->assertFalse($trend['compare']);
        $this->assertSame('10,000', number_format(9000 / $trend['points'][5]['y'] * 100));
        $this->assertSame(-100, $trend['change']);
        $this->assertSame('1 مليون', $this->read([0 => [2300000, 5]])['ticks'][1]['label']);
    }

    public function test_empty_shop_has_no_best_day_and_no_division_by_zero(): void
    {
        $trend = $this->read([], 30);
        $this->assertCount(30, $trend['points']);
        $this->assertSame([null, null, null], [$trend['change'], $trend['basket'], $trend['best']]);
        $this->assertEquals(0, max(array_column($trend['points'], 'y')));
    }
}
