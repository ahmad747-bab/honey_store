@extends('admin.layout')
@section('title', 'المندوبين')
@section('subtitle', 'الطلبات اللي عم تتجهّز مجمّعة حسب المنطقة، لتعطي كل منطقة لمندوب')

@section('content')
@include('admin.couriers.tabs')
<div data-live="rows" class="areas">
    @if (! $areas)
        <section class="card"><div class="empty"><x-admin.icon name="done" :size="34" /><p>كل الطلبات اللي عم تتجهّز صار معها مندوب.</p></div></section>
    @elseif (! $available)
        <section class="card"><div class="empty"><x-admin.icon name="couriers" :size="34" /><p>في طلبات ناطرة، بس ما في مندوبين لسا.</p><a href="{{ route('admin.couriers') }}" class="btn">ضيف مندوب</a></div></section>
    @else
        @foreach ($areas as $i => $area)
            <form action="{{ route('admin.couriers.give') }}" method="POST" class="card do" data-soft>@csrf
                <div class="size-top"><h2>{{ $area['name'] }}</h2><span class="muted">{{ \App\Support\Arabic::count(count($area['orders']), 'طلب', 'طلبين', 'طلبات') }}، {{ number_format($area['total']) }} ليرة</span></div>
                <ul class="picks-list">@foreach ($area['orders'] as $o)<li><label class="choice"><input type="checkbox" name="orders[]" value="{{ $o['id'] }}" checked><span><b>#{{ $o['id'] }} {{ $o['name'] }}</b><small>{{ $o['street'] ?: $o['area'] }}</small></span></label><span class="pill st-{{ $o['status'] }}">{{ $o['label'] }}</span></li>@endforeach</ul>
                <div class="bar-form">
                    <label>المندوب<select name="courier" required>@foreach ($available as $c)<option value="{{ $c['id'] }}" @selected($c['id'] === $area['suggest'])>{{ $c['name'] }} (معه {{ $c['open'] }})</option>@endforeach</select></label>
                    <button type="submit" class="btn">سلّمه الطلبات</button>
                </div>
                @if ($area['near'])<p class="muted">المندوب المختار معه طلبات بنفس المنطقة.</p>@endif
            </form>
        @endforeach
    @endif
</div>
@endsection
