{{--
    مخطط المبيعات التحليلي من SalesTrend: $trend و$key و$span.
    الخطوط SVG يتمدّد مع العرض، والكتابة والنقاط HTML بنسب مئوية فلا تتشوّه. القراءة عند المرور بـCSS وحده.
--}}
@php
    use App\Support\Arabic;
    $money = fn ($n) => number_format($n);
    $line = fn (string $y) => collect($trend['points'])->map(fn ($p) => round(100 - $p['x'], 3) . ',' . round(100 - $p[$y], 3))->implode(' ');
    $last = count($trend['points']) - 1;
    $best = $trend['best'];
    $few = $span <= 7;
    $tagged = $best === null ? [] : ($few || $last - $best > 4 ? [$best, $last] : [$best]);   // رقم على أعلى يوم وعلى اليوم فقط، والباقي بالمرور
    $older = $few ? 'الأسبوع اللي قبله' : 'الشهر اللي قبله';
@endphp
<dl class="trend-facts">
    <div><dt>مجموع الفترة</dt><dd><b data-roll="{{ $key }}-total">{{ $money($trend['total']) }}</b> ليرة</dd>
        @if ($trend['change'] === null)<dd class="fact-note">ما في مبيعات قبلها للمقارنة</dd>
        @else<dd class="fact-note {{ $trend['change'] < 0 ? 'down' : 'up' }}"><i aria-hidden="true">{{ $trend['change'] < 0 ? '▼' : '▲' }}</i> {{ $trend['change'] < 0 ? 'أقل' : 'أعلى' }} من {{ $older }} بـ {{ $money(abs($trend['change'])) }}%</dd>@endif</div>
    <div><dt>المتوسط اليومي</dt><dd><b data-roll="{{ $key }}-average">{{ $money($trend['average']) }}</b> ليرة</dd><dd class="fact-note">على {{ Arabic::count($span, 'يوم', 'يومين', 'أيام') }}</dd></div>
    <div><dt>متوسط الطلب</dt><dd>@if ($trend['basket'])<b data-roll="{{ $key }}-basket">{{ $money($trend['basket']) }}</b> ليرة @else<b>—</b>@endif</dd><dd class="fact-note">من {{ Arabic::count($trend['orders'], 'طلب', 'طلبين', 'طلبات') }}</dd></div>
    <div><dt>أعلى يوم</dt><dd>@if ($best !== null)<b>{{ $money($trend['points'][$best]['value']) }}</b> ليرة @else<b>—</b>@endif</dd><dd class="fact-note">{{ $best !== null ? $trend['points'][$best]['label'] . ' ' . $trend['points'][$best]['date'] : 'لسا ما في مبيعات' }}</dd></div>
</dl>
<ul class="keys" aria-hidden="true"><li class="k-now">{{ $few ? 'آخر 7 أيام' : 'آخر 30 يوم' }}</li>@if ($trend['compare'])<li class="k-before">{{ $older }}</li>@endif<li class="k-average">المتوسط اليومي</li>@if ($trend['before'] > 0 && ! $trend['compare'])<li class="k-none">{{ $older }} أعلى بكتير، أرقامه بالجدول</li>@endif</ul>
<div class="plot-box">
    <div class="plot" role="img" aria-label="منحنى المبيعات اليومية. المجموع {{ $money($trend['total']) }} ليرة، والمتوسط {{ $money($trend['average']) }} باليوم. كل الأرقام بالجدول تحته.">
        @foreach ($trend['ticks'] as $tick)<i class="axis" style="bottom: {{ $tick['y'] }}%"><span>{{ $tick['label'] }}</span></i>@endforeach
        <svg class="curves" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polygon class="c-area" points="100,100 {{ $line('y') }} 0,100"/>
            @if ($trend['compare'])<polyline class="c-before" points="{{ $line('beforeY') }}"/>@endif
        </svg>
        @if ($trend['total'] > 0)<i class="average" style="bottom: {{ $trend['averageY'] }}%"></i>@endif
        <svg class="curves" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline class="c-now" points="{{ $line('y') }}"/></svg>
        @foreach ($trend['points'] as $i => $p)
            <div class="slot {{ $p['x'] > 50 ? 'far' : '' }} {{ $few || in_array($i, $tagged, true) ? 'marked' : '' }} {{ $i === $last ? 'today' : ($i === 0 ? 'first' : '') }}" style="right: {{ $p['x'] }}%; width: {{ round(100 / $last, 3) }}%">
                @if ($trend['compare'])<i class="dot old" style="bottom: {{ $p['beforeY'] }}%"></i>@endif<i class="dot" style="bottom: {{ $p['y'] }}%"></i>
                @if (in_array($i, $tagged, true))<b class="peak" style="bottom: {{ $p['y'] }}%">{{ $money($p['value']) }}</b>@endif
                <div class="tip"><small>{{ $p['label'] }} {{ $p['date'] }}</small><b>{{ $money($p['value']) }} ليرة</b><span>{{ $p['orders'] ? Arabic::count($p['orders'], 'طلب', 'طلبين', 'طلبات') : 'بلا طلبات' }}</span>@if ($trend['before'] > 0)<span>{{ $older }} {{ $money($p['before']) }}</span>@endif</div>
            </div>
        @endforeach
    </div>
    <div class="days" aria-hidden="true">
        @foreach ($trend['points'] as $i => $p)
            @if ($few)<span class="{{ $i === $last ? 'now' : '' }}" style="right: {{ $p['x'] }}%">{{ $p['label'] }}<small>{{ $p['date'] }}</small></span>
            @elseif (($last - $i) % 5 === 0)<span class="{{ $i === $last ? 'now' : '' }}" style="right: {{ $p['x'] }}%">{{ $i === $last ? 'اليوم' : $p['date'] }}</span>@endif
        @endforeach
    </div>
</div>
<details class="numbers" :open="table" @toggle="table = $el.open">
    <summary>الأرقام بجدول</summary>
    <div class="numbers-box"><table>
        <thead><tr><th scope="col">اليوم</th><th scope="col">المبيعات</th><th scope="col">الطلبات</th>@if ($trend['before'] > 0)<th scope="col">{{ $older }}</th>@endif</tr></thead>
        <tbody>@foreach (array_reverse($trend['points']) as $p)<tr><th scope="row">{{ $p['label'] }} <small>{{ $p['date'] }}</small></th><td>{{ $money($p['value']) }}</td><td>{{ $p['orders'] }}</td>@if ($trend['before'] > 0)<td>{{ $money($p['before']) }}</td>@endif</tr>@endforeach</tbody>
    </table></div>
    <p class="hint">الطلبات الملغاة مو محسوبة، واليوم لسا ما خلص.</p>
</details>
