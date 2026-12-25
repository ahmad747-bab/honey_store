@extends('admin.layout')
@section('title', 'العروض')
@section('subtitle', 'شو شغّال هلأ، كم باع كل عرض، وكم ربحنا منه')

@php
    use App\Services\Admin\AdminOffers;
    use App\Support\Arabic;
    $open = fn (int $id) => route('admin.offers', $query + ['offer' => $id]);
@endphp

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="offer">
    <div class="tabs-row" data-live="tabs">
        <nav class="tabs" aria-label="حالة العروض">
            @foreach (AdminOffers::STATES as $key => $label)
                <a href="{{ route('admin.offers', $key === 'running' ? [] : ['status' => $key]) }}" data-soft class="tab {{ $filter === $key ? 'on' : '' }}" @if ($filter === $key) aria-current="true" @endif>{{ $label }} <b>{{ $counts[$key] }}</b></a>
            @endforeach
        </nav>
        <div class="tabs"><a href="{{ url('/offers') }}" class="ghost" target="_blank" rel="noopener">شوف صفحة العروض</a><a href="{{ route('admin.offers.create') }}" class="btn"><x-admin.icon name="plus" :size="18" />عرض جديد</a></div>
    </div>
    <div class="orders-grid even">
        <section class="card list" aria-label="قائمة العروض">
            <div data-live="rows">
                @if ($offers->isEmpty())
                    <div class="empty"><x-admin.icon name="offers" :size="34" /><p>{{ ['running' => 'ما في عروض شغّالة هلأ.', 'coming' => 'ما في عروض جاية.', 'done' => 'ما في عروض خالصة.'][$filter] }}</p>@if ($filter !== 'done')<a href="{{ route('admin.offers.create') }}" class="btn">اعمل عرض</a>@endif</div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">العرض</th><th scope="col">الحسم</th><th scope="col">انباع</th></tr></thead>
                        <tbody>
                        @foreach ($offers as $offer)
                            <tr data-href="{{ $open($offer['id']) }}" data-row="{{ $offer['id'] }}" class="{{ $current && $current['id'] === $offer['id'] ? 'is-current' : '' }}">
                                <th scope="row"><span class="thumb">@if ($offer['image'])<img src="{{ $offer['image'] }}" alt="" width="46" height="46" loading="lazy">@endif<span><a href="{{ $open($offer['id']) }}" data-soft>{{ $offer['name'] }}</a><small><span class="kind k-{{ $offer['kind'] }}">{{ $offer['title'] ?? $offer['label'] }}</span> {{ $offer['size'] }}</small></span></span></th>
                                <td><strong><bdi>{{ $offer['discount'] }}</bdi></strong><small class="{{ $offer['last'] ? 'loss' : '' }}">{{ $offer['last'] ? 'آخر فرصة، ' : '' }}{{ $offer['time'] }}</small></td>
                                <td data-label="انباع" class="{{ $offer['result']['count'] ? '' : 'nil' }}">{{ $offer['result']['count'] ? Arabic::count($offer['result']['count'], 'قطعة', 'قطعتين', 'قطع') : '—' }}@if ($offer['result']['count'])<small class="{{ $offer['result']['profit'] < 0 ? 'loss' : 'gain' }}">{{ $offer['result']['profit'] < 0 ? 'خسارة' : 'ربح' }} {{ number_format(abs($offer['result']['profit'])) }}</small>@endif</td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                    <x-admin.pages :list="$offers" />
                @endif
            </div>
        </section>
        <section class="card panel" aria-label="تفاصيل العرض" data-live="panel">
            @if ($current)
                @include('admin.offers.panel', ['offer' => $current])
            @elseif ($missing)
                <div class="empty"><p>هالعرض مو موجود.</p><a href="{{ route('admin.offers', $query) }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="offers" :size="34" /><p>اختار عرض لتشوف شو باع وتتحكم فيه.</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
