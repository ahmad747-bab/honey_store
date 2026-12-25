@extends('admin.layout')
@section('title', 'الموردين')
@section('subtitle', 'كل مورد وأسعاره بالمرطبان')

@php
    $open = fn (int $id) => route('admin.suppliers.list', ['supplier' => $id]);
    $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0);
    $adding = ! $missing && $suppliers->isEmpty();
@endphp

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="supplier">
    @include('admin.suppliers.tabs')
    <div class="orders-grid even">
        <section class="card list" aria-label="قائمة الموردين">
            <div data-live="rows">
                @if ($suppliers->isEmpty())
                    <div class="empty"><p>لسا ما ضفت ولا مورد.</p></div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">المورد</th><th scope="col">الأصناف</th><th scope="col">طلبات التوريد</th></tr></thead>
                        <tbody>
                        @foreach ($suppliers as $s)
                            <tr data-href="{{ $open($s['id']) }}" data-row="{{ $s['id'] }}" class="{{ $current && $current['id'] === $s['id'] ? 'is-current' : '' }} {{ $s['active'] ? '' : 'is-off' }}">
                                <th scope="row"><div class="person"><x-admin.avatar :name="$s['name']" /><div><a href="{{ $open($s['id']) }}" data-soft>{{ $s['name'] }}</a><small>{{ $s['city'] ?: '—' }}{{ $s['active'] ? '' : '، موقوف' }}</small></div></div></th>
                                <td data-label="الأصناف">{{ $s['items'] }}</td><td data-label="طلبات التوريد">{{ $s['count'] }}</td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                @endif
            </div>
            <details class="hold add" @if ($adding || ($errors->has('name') && ! $missing)) open @endif><summary>ضيف مورد جديد</summary>
                @include('admin.suppliers.fields', ['supplier' => null, 'action' => route('admin.suppliers.save')])
            </details>
        </section>

        <section class="card panel" aria-label="ملف المورد" data-live="panel">
            @if ($current)
                <div class="panel-in" data-panel="{{ $current['id'] }}">
                    <a href="{{ route('admin.suppliers.list') }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>
                    <div class="panel-head"><x-admin.avatar :name="$current['name']" /><h2>{{ $current['name'] }}</h2>@unless ($current['active'])<span class="pill">موقوف</span>@endunless</div>
                    @if ($current['contact'] || $current['city'] || $current['notes'])<div class="box">@if ($current['contact'])<p><strong>{{ $current['contact'] }}</strong></p>@endif @if ($current['city'])<p>{{ $current['city'] }}</p>@endif @if ($current['notes'])<p>{{ $current['notes'] }}</p>@endif</div>@endif
                    @if (($current['active'] && $current['prices']) || $current['phone'])<p class="links">
                        @if ($current['active'] && $current['prices'])<a href="{{ route('admin.suppliers.create', ['supplier' => $current['id']]) }}" class="btn">اطلب منه</a>@endif
                        @if ($current['phone'])<a href="tel:{{ $current['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $current['phone'] }}</span></a>@endif
                    </p>@endif

                    <div class="box">
                        <p><strong>صفحته الخاصة</strong></p>
                        <p class="muted">منها بيجاوب على طلباتك وبيعبّي أسعاره بنفسه، بلا حساب ولا كلمة سر.</p>
                        <p class="links">
                            <a href="{{ $current['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />ابعتها بواتساب</a>
                            <button type="button" class="ghost" data-copy="{{ $current['url'] }}">انسخ الرابط</button>
                            <a href="{{ $current['view'] }}" class="ghost" target="_blank" rel="noopener">شوفها</a>
                        </p>
                        @include('admin.notify-state', ['on' => $current['notified'], 'thing' => 'طلب توريد'])
                        @include('admin.suppliers.link-hint', ['reachable' => $current['reachable'], 'online' => $current['online']])
                    </div>

                    <h3>أسعاره بالمرطبان</h3>
                    @include('supplier.prices-form', ['prices' => $current['prices'], 'save' => route('admin.suppliers.prices', $current['id']), 'add' => route('admin.suppliers.price', $current['id']), 'soft' => true])
                    @if ($current['orders'])
                        <h3>آخر طلباته</h3>
                        <ul class="ask-list">@foreach ($current['orders'] as $o)<li><a href="{{ route('admin.suppliers', ['supply' => $o['id']]) }}"><bdi>#{{ $o['id'] }}</bdi></a><span>{{ $o['label'] }}، {{ $o['when'] }}</span><b>{{ number_format($o['total']) }}</b></li>@endforeach</ul>
                    @endif
                    <details class="hold"><summary>عدّل معلومات المورد</summary>
                        @include('admin.suppliers.fields', ['supplier' => $current, 'action' => route('admin.suppliers.update', $current['id'])])
                    </details>
                </div>
            @elseif ($missing)
                <div class="empty"><p>هالمورد مو موجود.</p><a href="{{ route('admin.suppliers.list') }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="suppliers" :size="34" /><p>{{ $suppliers->isEmpty() ? 'ضيف أول مورد، وبعدها بتكتب أسعاره هون.' : 'اختار مورد لتشوف أسعاره وتطلب منه.' }}</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
