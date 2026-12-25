@extends('admin.layout')
@section('title', 'الموردين')
@section('subtitle', 'كل مورد وأسعاره بالكرتونة')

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
                                <th scope="row"><a href="{{ $open($s['id']) }}" data-soft>{{ $s['name'] }}</a><small>{{ $s['city'] ?: '—' }}{{ $s['active'] ? '' : '، موقوف' }}</small></th>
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
                    <div class="panel-head"><h2>{{ $current['name'] }}</h2>@unless ($current['active'])<span class="pill">موقوف</span>@endunless</div>
                    @if ($current['contact'] || $current['city'] || $current['notes'])<div class="box">@if ($current['contact'])<p><strong>{{ $current['contact'] }}</strong></p>@endif @if ($current['city'])<p>{{ $current['city'] }}</p>@endif @if ($current['notes'])<p>{{ $current['notes'] }}</p>@endif</div>@endif
                    <p class="links">
                        @if ($current['active'] && $current['prices'])<a href="{{ route('admin.suppliers.create', ['supplier' => $current['id']]) }}" class="btn">اطلب منه</a>@endif
                        @if ($current['phone'])<a href="tel:{{ $current['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $current['phone'] }}</span></a>@endif
                        @if ($current['whatsapp'])<a href="{{ $current['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />واتساب</a>@endif
                    </p>

                    <h3>أسعاره بالكرتونة</h3>
                    @if ($current['prices'])
                        <form action="{{ route('admin.suppliers.prices', $current['id']) }}" method="POST" class="do" data-soft data-keep>
                            @csrf
                            @foreach ($current['prices'] as $price)
                                @php $name = "rows[{$price['id']}]"; @endphp
                                <fieldset class="size" x-data="{ pack: '{{ $price['pack'] }}', price: '{{ $price['price'] }}', gone: false }" :class="gone && 'is-off'">
                                    <legend class="sr">{{ $price['name'] }} {{ $price['size'] }}</legend>
                                    <div class="size-top"><strong>{{ $price['name'] }}، {{ $price['size'] }}</strong><label class="switch"><input type="checkbox" name="{{ $name }}[remove]" value="1" x-model="gone"><span>شيله</span></label></div>
                                    <div class="pair-in">
                                        <label>قطع بالكرتونة<x-admin.number name="{{ $name }}[pack]" value="{{ $price['pack'] }}" x-model="pack" required /></label>
                                        <label>سعر الكرتونة<x-admin.number name="{{ $name }}[price]" value="{{ $price['price'] }}" x-model="price" required /></label>
                                    </div>
                                    <p class="profit" x-show="price > 0 && pack > 0" :class="{{ $price['sell'] ?: 'Infinity' }} < price / pack ? 'loss' : 'gain'">القطعة بـ <b x-text="(price / pack).toLocaleString('en', { maximumFractionDigits: 2 })"></b>، {{ $price['sell'] > 0 ? 'وبتنباع بـ ' . $money($price['sell']) : 'وما إلها سعر بيع لسا' }}</p>
                                </fieldset>
                            @endforeach
                            <button type="submit" class="btn">احفظ الأسعار</button>
                        </form>
                    @else
                        <p class="muted">ما في أسعار لسا. ضيف أول صنف من تحت.</p>
                    @endif
                    <details class="hold" @if (! $current['prices']) open @endif><summary>ضيف صنف لقائمته</summary>
                        <form action="{{ route('admin.suppliers.price', $current['id']) }}" method="POST" class="do" data-soft>
                            @csrf
                            <label for="size">الصنف</label>
                            <select id="size" name="size" required><option value="">اختار المنتج والحجم</option>@foreach ($sizes as $product => $list)<optgroup label="{{ $product }}">@foreach ($list as $id => $label)<option value="{{ $id }}">{{ $product }}، {{ $label }}</option>@endforeach</optgroup>@endforeach</select>
                            <div class="pair-in"><label>قطع بالكرتونة<x-admin.number name="pack" value="12" required /></label><label>سعر الكرتونة<x-admin.number name="price" required /></label></div>
                            <button type="submit" class="ghost">ضيفه</button>
                        </form>
                    </details>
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
