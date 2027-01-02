<?php

namespace Tests\Unit;

use App\Support\Arabic;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class ArabicTest extends TestCase
{
    public function test_counted_words(): void
    {
        $piece = fn (int $n) => Arabic::count($n, 'قطعة', 'قطعتين', 'قطع');
        $this->assertSame(['قطعة واحدة', 'قطعتين', '5 قطع', '12 قطعة', '1,103 قطع', '0 قطعة'], array_map($piece, [1, 2, 5, 12, 1103, 0]));
        $this->assertSame('طلب واحد', Arabic::count(1, 'طلب', 'طلبين', 'طلبات'));
    }

    public function test_time_that_passed(): void
    {
        $this->travelTo(Carbon::parse('2026-12-25 12:00:00'));
        $this->assertNull(Arabic::ago(null));
        $this->assertSame(['هلأ', 'منذ 5 دقائق', 'منذ يومين'], array_map(fn ($m) => Arabic::ago(now()->subMinutes($m)), [0, 5, 2880]));
    }
}
