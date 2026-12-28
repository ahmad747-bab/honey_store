@extends('admin.layout')
@section('title', 'الطلبات')
@section('subtitle', 'اكبس على أي طلب لتشوف تفاصيله وتنقله للخطوة الجاية')

@php
    use App\Services\Admin\AdminOrders;
    $money = fn ($n) => number_format($n);
    $tabs = ['all' => 'الكل'] + array_map(fn ($s) => $s[0], AdminOrders::STATUSES);
    $watch = ['refund' => 'لازم ترجع مصاريها', 'failed' => 'ما تسلّمت', 'late' => 'متأخرة', 'unpaid' => 'دفعات ناطرة'];   // تصنيفات تنبيه: تظهر عند وجود شيء فيها
    $open = fn (int $id) => route('admin.orders', $query + ['order' => $id]);
@endphp

@section('tools')
    <x-admin.search route="admin.orders" :value="$search" :filter="$filter" hint="رقم الطلب، اسم الزبون أو هاتفه" />
@endsection

@section('content')
<div x-data="ordersPage" class="orders {{ $missing ? 'has-order' : '' }}" data-detail="order">
    <div class="tabs-row" data-live="tabs">
        <nav class="tabs" aria-label="تصنيف الطلبات">
            @foreach ($tabs + $watch as $key => $label)
                @continue(isset($watch[$key]) && ! $counts[$key] && $filter !== $key)
                <a href="{{ route('admin.orders', array_filter(['status' => $key === 'all' ? null : $key, 'q' => $search])) }}" data-soft
                   class="tab {{ $filter === $key ? 'on' : '' }} {{ isset($watch[$key]) ? 'watch' : '' }}" @if ($filter === $key) aria-current="true" @endif>{{ $label }} <b>{{ $counts[$key] }}</b></a>
            @endforeach
        </nav>
        @if ($counts['pending'])
            <button type="button" class="btn" data-dialog="{{ route('admin.orders.waiting') }}">بلّش تجهيز الكل</button>
        @endif
    </div>

    <div class="orders-grid">
        <section class="card list" aria-label="قائمة الطلبات">
            <div data-live="rows">
                @if ($search !== '')<p class="found">نتائج البحث عن «{{ $search }}»: {{ $orders->total() }} <a href="{{ route('admin.orders', array_diff_key($query, ['q' => 1, 'page' => 1])) }}" data-soft>إلغاء البحث</a></p>@endif
                @if ($orders->isEmpty())
                    <div class="empty"><p>ما في طلبات هون.</p></div>
                @else
                    <div class="scroll"><table class="table picks">
                        <thead><tr>
                            <th scope="col" class="tick"><input type="checkbox" aria-label="حدّد كل اللي بالصفحة" :checked="allPicked()" @change="pickAll($event.target.checked)"></th>
                            <th scope="col">الطلب</th><th scope="col">الزبون</th><th scope="col">الإجمالي</th><th scope="col">الحالة</th>
                        </tr></thead>
                        <tbody>
                        @foreach ($orders as $order)
                            <tr data-href="{{ $open($order['id']) }}" data-row="{{ $order['id'] }}" data-status="{{ $order['status'] }}" class="{{ $current && $current['id'] === $order['id'] ? 'is-current' : '' }}" :class="picked.includes('{{ $order['id'] }}') && 'is-picked'">
                                <td class="tick"><input type="checkbox" value="{{ $order['id'] }}" x-model="picked" aria-label="حدّد الطلب {{ $order['id'] }}"></td>
                                <th scope="row"><a href="{{ $open($order['id']) }}" data-soft dir="ltr">#{{ $order['id'] }}</a></th>
                                <td><strong>{{ $order['name'] }}</strong>@if ($order['type'])<span class="tag">{{ $order['type'] }}</span>@endif<small>{{ $order['city'] }}، {{ $order['when'] }}</small></td>
                                <td><strong>{{ $money($order['total']) }} ليرة</strong><small>@include('admin.orders.pay', ['payment' => $order['payment'], 'sent' => $order['sent'], 'refund' => $order['refund']])</small></td>
                                <td><span class="pill st-{{ $order['status'] }}">{{ $order['label'] }}</span><small>@if ($order['failed'])<span class="late">ما قدر يسلّمه</span>@elseif ($order['late'])<span class="late">متأخر</span>@endif @if ($order['courier'] && $order['status'] !== 'cancelled'){{ $order['courier'] }}@if ($order['arrived'])، وصل عند الزبون @endif @endif</small></td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                    <x-admin.pages :list="$orders" />
                @endif
            </div>
        </section>

        <section class="card panel" aria-label="تفاصيل الطلب" data-live="panel">
            @if ($current)
                @include('admin.orders.panel', ['order' => $current])
            @elseif ($missing)
                <div class="empty"><p>ما في طلب برقم #{{ $missing }}.</p><a href="{{ route('admin.orders', $query) }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="orders" :size="34" /><p>اختار طلب من القائمة لتشوف تفاصيله.</p></div>
            @endif
        </section>
    </div>

    {{-- العمل الجماعي: كل زر يأخذ من المحدّد الطلبات التي تناسبه فقط --}}
    <div class="bulk" x-show="picked.length" x-cloak x-transition.opacity>
        <strong x-text="say(picked.length)"></strong>
        @foreach (['prepare' => 'بلّش تجهيز'] as $action => $label)
            <form action="{{ route('admin.orders.bulk') }}" method="POST" data-soft x-show="fit('{{ AdminOrders::BULK[$action] }}').length">
                @csrf<input type="hidden" name="action" value="{{ $action }}">
                <template x-for="id in fit('{{ AdminOrders::BULK[$action] }}')" :key="id"><input type="hidden" name="ids[]" :value="id"></template>
                <button type="submit" class="btn"><span x-text="`{{ $label }} (${fit('{{ AdminOrders::BULK[$action] }}').length})`"></span></button>
            </form>
        @endforeach
        <form action="{{ route('admin.orders.bulk') }}" method="POST" data-soft x-show="fit('preparing').length" class="bulk-courier">
            @csrf<input type="hidden" name="action" value="handover">
            <template x-for="id in fit('preparing')" :key="id"><input type="hidden" name="ids[]" :value="id"></template>
            <label class="sr" for="bulk-courier">المندوب</label>
            <select id="bulk-courier" name="courier" required>
                <option value="">اختار المندوب</option>
                @foreach ($couriers as $courier)<option value="{{ $courier['id'] }}">{{ $courier['name'] }} (معه {{ $courier['open'] }})</option>@endforeach
            </select>
            <button type="submit" class="btn"><span x-text="`سلّمهم (${fit('preparing').length})`"></span></button>
        </form>
        <span x-show="! fit('pending').length && ! fit('preparing').length">المحدّد ما إله خطوة جماعية.</span>
        <button type="button" class="ghost" @click="picked = []">إلغاء التحديد</button>
    </div>
</div>
@endsection
