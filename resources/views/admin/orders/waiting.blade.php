@extends('admin.layout')
@section('title', 'تجهيز الطلبات الجديدة')

@php use App\Support\Arabic; $count = fn ($list) => Arabic::count(count($list), 'طلب', 'طلبين', 'طلبات'); @endphp

@section('content')
{{-- يُفتح كنافذة فوق الصفحة (data-dialog)، ويعمل كصفحة عادية أيضاً --}}
<div class="card" data-live="dialog">
    <div class="ask">
        <h2 id="dialog-title">{{ $ready ? 'بلّش تجهيز ' . $count($ready) . '؟' : 'ما في طلبات جاهزة للتجهيز' }}</h2>
        @if ($ready)
            <p>مجموعها <b>{{ number_format($total) }}</b> ليرة.</p>
            <ul class="ask-list">@foreach ($ready as $order)<li><bdi>#{{ $order['id'] }}</bdi><span>{{ $order['name'] }}، {{ $order['city'] }}</span><b>{{ number_format($order['total']) }}</b></li>@endforeach</ul>
        @endif
        @if ($aside)
            <h3>على جنب: {{ $count($aside) }} دفعتها ما تأكدت</h3>
            <p>تأكد من وصول المبلغ على شام كاش، وبعدها بلّش تجهيزها من صفحة الطلب.</p>
            <ul class="ask-list aside">@foreach ($aside as $order)<li><a href="{{ route('admin.orders', ['status' => 'pending', 'order' => $order['id']]) }}"><bdi>#{{ $order['id'] }}</bdi></a><span>{{ $order['name'] }}، {{ $order['city'] }}</span><b>{{ number_format($order['total']) }}</b></li>@endforeach</ul>
        @endif
        <div class="ask-end">
            @if ($ready)
                <form action="{{ route('admin.orders.bulk') }}" method="POST" data-soft>
                    @csrf<input type="hidden" name="action" value="prepare">
                    @foreach ($ready as $order)<input type="hidden" name="ids[]" value="{{ $order['id'] }}">@endforeach
                    <button type="submit" class="btn big">بلّش تجهيز {{ $count($ready) }}</button>
                </form>
            @endif
            <button type="button" class="ghost" data-close>رجوع</button>
        </div>
    </div>
</div>
@endsection
