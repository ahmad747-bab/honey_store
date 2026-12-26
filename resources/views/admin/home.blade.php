@extends('admin.layout')
@section('title', now(config('store.timezone'))->hour < 12 ? 'صباح الخير' : 'مسا الخير')
@section('subtitle', $date)

@php
    use App\Support\Arabic;
    $money = fn ($n) => number_format($n);
    $link = fn (string $route, array $query = []) => Route::has($route) ? route($route, $query) : null;
@endphp

@section('tools')
    <x-admin.search route="admin.orders" hint="رقم الطلب، اسم الزبون أو هاتفه" />
@endsection

@section('hero')
{{-- عسل الخلايا المليانة --}}
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="hex-gold" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".55" stop-color="#f7b429"/><stop offset="1" stop-color="#e08a0b"/></linearGradient>
    <linearGradient id="hex-done" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#9a5318"/><stop offset="1" stop-color="#5a2607"/></linearGradient>
</defs></svg>
<section class="hero" data-live="hero">
    <div class="hero-sales">
        <span>مبيعات اليوم</span>
        <strong data-roll="sales">{{ $money($today['sales']) }}</strong>
        @if ($today['orders'])
            <span>ليرة جديدة من {{ Arabic::count($today['orders'], 'طلب', 'طلبين', 'طلبات') }}</span>
        @else
            <span>لسا ما في طلبات اليوم</span>
        @endif
        @if ($today['diff'] !== null && $today['orders'])
            <em>{{ $today['diff'] === 0 ? 'متل مبارح بالضبط' : ($today['diff'] > 0 ? 'أعلى' : 'أقل') . ' من مبارح بـ ' . abs($today['diff']) . '%' }}</em>
        @endif
    </div>
    <div class="hero-journey">
        <p>رحلة الطلبات</p>
        <div class="cells">
            @foreach ($stages as $stage)
                @unless ($loop->first)<i class="ln" aria-hidden="true"></i>@endunless
                @php $url = $link('admin.orders', ['status' => $stage['status']]); @endphp
                <{{ $url ? 'a' : 'div' }} @if ($url) href="{{ $url }}" @endif class="hex hex-{{ $stage['status'] }} {{ $stage['count'] ? '' : 'is-empty' }}" data-stage="{{ $stage['status'] }}">
                    <svg aria-hidden="true" viewBox="0 0 106 118"><path fill="url(#{{ $stage['status'] === 'delivered' ? 'hex-done' : 'hex-gold' }})" d="M53 3Q56 3 59 5L97 27Q102 30 102 36V82Q102 88 97 91L59 113Q53 116 47 113L9 91Q4 88 4 82V36Q4 30 9 27L47 5Q50 3 53 3Z"/></svg>
                    <b data-roll="stage-{{ $stage['status'] }}">{{ $stage['count'] }}</b><span>{{ $stage['label'] }}</span>
                </{{ $url ? 'a' : 'div' }}>
            @endforeach
        </div>
    </div>
</section>
@endsection

@section('content')
<div class="home">
<div>
    <section class="card" x-data="{ by: 'week', drawn: false, table: false, show(by) { this.by = by; this.drawn = false; requestAnimationFrame(() => this.drawn = true); } }">
        <div class="card-head">
            <h2>تحليل المبيعات</h2>
            <button type="button" class="tab on" :class="{ on: by === 'week' }" @click="show('week')">آخر 7 أيام</button>
            <button type="button" class="tab" :class="{ on: by === 'month' }" @click="show('month')">آخر 30 يوم</button>
        </div>
        <div data-live="chart">
            @foreach ($trends as $key => $trend)
                <div class="trend" :class="drawn && 'is-drawn'" x-show="by === '{{ $key }}'" @if ($key !== 'week') style="display: none" @endif>
                    @include('admin.trend', ['span' => count($trend['points'])])
                </div>
            @endforeach
        </div>
    </section>

    <section class="card" data-live="latest">
        <div class="card-head"><h2>آخر الطلبات</h2>@if ($url = $link('admin.orders'))<a href="{{ $url }}" class="ghost">كل الطلبات</a>@endif</div>
        @forelse ($latest as $order)
            @php $url = Route::has('admin.orders') ? route('admin.orders', ['order' => $order['id']]) : null; @endphp
            <{{ $url ? 'a' : 'div' }} @if ($url) href="{{ $url }}" @endif class="order-line" data-row="{{ $order['id'] }}">
                <b class="num" dir="ltr">#{{ $order['id'] }}</b>
                <span class="who-line"><strong>{{ $order['name'] }}</strong><small>{{ $order['city'] }}، {{ $order['when'] }}</small></span>
                <span class="sum">{{ $money($order['total']) }} ليرة</span>
                <span class="pill st-{{ $order['status'] }}">{{ $order['label'] }}</span>
            </{{ $url ? 'a' : 'div' }}>
        @empty
            <div class="empty"><p>ما في طلبات بعد.</p></div>
        @endforelse
    </section>
</div>
<div>
    <section class="card desk" data-live="desk">
        <h2>مكتبي</h2>
        @forelse ($desk as $task)
            @php $url = $link($task['route'], $task['query']); @endphp
            <div class="task {{ in_array($task['key'], ['late', 'failed'], true) ? 'is-late' : '' }}" data-task="{{ $task['key'] }}">
                <{{ $url ? 'a' : 'div' }} @if ($url) href="{{ $url }}" @endif class="task-link"><b data-roll="desk-{{ $task['key'] }}">{{ $task['count'] }}</b><span>{{ $task['label'] }}</span>@if ($url)<x-admin.icon name="next" :size="18" />@endif</{{ $url ? 'a' : 'div' }}>
                @if ($task['key'] === 'orders')<button type="button" class="btn small" data-dialog="{{ route('admin.orders.waiting') }}">بلّش تجهيزهم</button>@endif
                @if ($task['key'] === 'products')<button type="button" class="btn small" data-dialog="{{ route('admin.products.refill') }}">عبّيهم</button>@endif
            </div>
        @empty
            <div class="empty"><x-admin.icon name="done" :size="30" /><p>مكتبك فاضي، ما في شي ناطرك.</p></div>
        @endforelse
    </section>

    <section class="card" data-live="best">
        <h2>الأكثر مبيعًا بآخر 7 أيام</h2>
        @forelse ($best as $product)
            <div class="best">
                <figure>@if ($product['image'])<img src="{{ $product['image'] }}" alt="" width="54" height="54" loading="lazy">@endif<figcaption>{{ $loop->iteration }}</figcaption></figure>
                <div><p><strong>{{ $product['name'] }}</strong><span>{{ Arabic::count($product['sold'], 'قطعة', 'قطعتين', 'قطع') }}</span></p><i><u data-level="best-{{ $product['name'] }}" style="--part: {{ $product['width'] / 100 }}"></u></i></div>
            </div>
        @empty
            <div class="empty"><p>ما في مبيعات بآخر 7 أيام.</p></div>
        @endforelse
    </section>
</div>
</div>
@endsection
