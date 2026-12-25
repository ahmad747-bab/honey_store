@extends('admin.layout')
@section('title', 'المنتجات والمخزون')
@section('subtitle', 'السعر والكمية والكلفة لكل حجم')

@php
    use App\Services\Admin\AdminProducts;
    $money = fn ($n) => number_format($n);
    $open = fn (int $id) => route('admin.products', $query + ['product' => $id]);
@endphp

@section('tools')
    <x-admin.search route="admin.products" :value="$search" :filter="$filter" hint="اسم المنتج" />
@endsection

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="product">
    <div class="tabs-row" data-live="tabs">
        <nav class="tabs" aria-label="تصنيف المنتجات">
            @foreach (AdminProducts::FILTERS as $key => $label)
                <a href="{{ route('admin.products', array_filter(['status' => $key === 'all' ? null : $key, 'q' => $search])) }}" data-soft class="tab {{ $filter === $key ? 'on' : '' }} {{ $key === 'out' && $counts['out'] ? 'watch' : '' }}" @if ($filter === $key) aria-current="true" @endif>{{ $label }} <b>{{ $counts[$key] }}</b></a>
            @endforeach
        </nav>
        <div class="tabs">
            @if ($counts['out'] || $counts['low'])<button type="button" class="ghost" data-dialog="{{ route('admin.products.refill') }}">عبّي اللي خلصوا</button>@endif
            <a href="{{ route('admin.products.prices') }}" class="ghost">غيّر الأسعار بنسبة</a>
            <a href="{{ route('admin.products.new') }}" class="btn"><x-admin.icon name="plus" :size="18" />منتج جديد</a>
        </div>
    </div>

    <div class="orders-grid even">
        <section class="card list" aria-label="قائمة المنتجات">
            <div data-live="rows">
                @if ($search !== '')<p class="found">نتائج البحث عن «{{ $search }}»: {{ $products->count() }} <a href="{{ route('admin.products', array_diff_key($query, ['q' => 1])) }}" data-soft>إلغاء البحث</a></p>@endif
                @if ($products->isEmpty())
                    <div class="empty"><p>ما في منتجات هون.</p></div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">المنتج</th><th scope="col">المخزون</th><th scope="col">السعر</th></tr></thead>
                        <tbody>
                        @foreach ($products as $product)
                            <tr data-href="{{ $open($product['id']) }}" data-row="{{ $product['id'] }}" class="{{ $current && $current['id'] === $product['id'] ? 'is-current' : '' }} {{ $product['active'] ? '' : 'is-off' }}">
                                <th scope="row"><span class="thumb">@if ($product['image'])<img src="{{ $product['image'] }}" alt="" width="46" height="46" loading="lazy">@endif<span><a href="{{ $open($product['id']) }}" data-soft>{{ $product['name'] }}</a><small>{{ $product['category'] }}</small></span></span></th>
                                <td>
                                    @if (! $product['active'])<span class="pill">مخفي</span>
                                    @elseif ($product['out'])<span class="pill bad">خلص {{ $product['out'] === $product['count'] ? 'كله' : ($product['out'] === 1 ? 'حجم' : ($product['out'] === 2 ? 'حجمين' : $product['out'] . ' أحجام')) }}</span>
                                    @elseif ($product['low'])<span class="pill st-pending">قرّب يخلص</span>
                                    @else<strong>{{ $money($product['stock']) }}</strong>@endif
                                    @if ($product['active'] && ($product['out'] || $product['low']))<small>الموجود {{ $money($product['stock']) }}</small>@endif
                                </td>
                                <td class="range">@if (! $product['count'])—@elseif ($product['to'] > $product['from'])من {{ $money($product['from']) }} لـ {{ $money($product['to']) }}@else{{ $money($product['from']) }}@endif</td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                @endif
            </div>
        </section>

        <section class="card panel" aria-label="تفاصيل المنتج" data-live="panel">
            @if ($current)
                @include('admin.products.panel', ['product' => $current])
            @elseif ($missing)
                <div class="empty"><p>هالمنتج مو موجود.</p><a href="{{ route('admin.products', $query) }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="products" :size="34" /><p>اختار منتج لتعدّل أسعاره وكمياته.</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
