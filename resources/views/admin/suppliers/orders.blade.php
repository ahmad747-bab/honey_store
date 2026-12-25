@extends('admin.layout')
@section('title', 'الموردين')
@section('subtitle', 'اطلب البضاعة، المورد بيجاوب من صفحته، ولما توصل بيزيد المخزون وبتنحسب الكلفة')

@php
    use App\Services\Admin\AdminSuppliers;
    $open = fn (int $id) => route('admin.suppliers', $query + ['supply' => $id]);
@endphp

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="supply">
    @include('admin.suppliers.tabs')
    <div class="orders-grid even">
        <section class="card list" aria-label="طلبات التوريد">
            <div data-live="rows">
                @if ($orders->isEmpty())
                    <div class="empty"><x-admin.icon name="suppliers" :size="34" />
                        @if ($counts['suppliers'])<p>ما في طلبات توريد لسا.</p><a href="{{ route('admin.suppliers.create') }}" class="btn">اعمل أول طلب</a>
                        @else<p>ابدأ بإضافة مورد وأسعاره، وبعدها فيك تطلب منه.</p><a href="{{ route('admin.suppliers.list') }}" class="btn">ضيف مورد</a>@endif
                    </div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">الطلب</th><th scope="col">الحالة</th><th scope="col">الإجمالي</th></tr></thead>
                        <tbody>
                        @foreach ($orders as $order)
                            <tr data-href="{{ $open($order['id']) }}" data-row="{{ $order['id'] }}" class="{{ $current && $current['id'] === $order['id'] ? 'is-current' : '' }}">
                                <th scope="row"><a href="{{ $open($order['id']) }}" data-soft>{{ $order['supplier'] }}</a><small><bdi>#{{ $order['id'] }}</bdi>، {{ $order['when'] }}</small></th>
                                <td><span class="pill sp-{{ $order['status'] }}">{{ $order['label'] }}</span></td>
                                <td><strong>{{ number_format($order['total']) }}</strong><small>{{ \App\Support\Arabic::jars($order['jars']) }}</small></td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                    <x-admin.pages :list="$orders" />
                @endif
            </div>
        </section>
        <section class="card panel" aria-label="تفاصيل طلب التوريد" data-live="panel">
            @if ($current)
                @include('admin.suppliers.order', ['order' => $current])
            @elseif ($missing)
                <div class="empty"><p>ما في طلب توريد برقم #{{ $missing }}.</p><a href="{{ route('admin.suppliers', $query) }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="suppliers" :size="34" /><p>اختار طلب توريد لتشوف خطوته الجاية.</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
