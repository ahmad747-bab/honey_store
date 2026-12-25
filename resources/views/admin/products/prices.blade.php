@extends('admin.layout')
@section('title', 'غيّر الأسعار بنسبة')
@section('subtitle', 'شوف السعر الجديد لكل حجم قبل ما تأكد')

@section('content')
<section class="card">
    <form action="{{ route('admin.products.prices') }}" method="GET" class="bar-form">
        <label for="way">شو بدك تعمل؟<select id="way" name="way"><option value="up" @selected($percent >= 0)>ارفع الأسعار</option><option value="down" @selected($percent < 0)>نزّل الأسعار</option></select></label>
        <label for="by">النسبة %<input id="by" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="by" value="{{ $percent ? abs($percent) : '' }}" placeholder="مثلًا 10" required></label>
        <label for="category">على شو؟
            <select id="category" name="category"><option value="">كل المنتجات</option>@foreach ($categories as $id => $name)<option value="{{ $id }}" @selected($id === $category)>{{ $name }}</option>@endforeach</select>
        </label>
        <button type="submit" class="ghost">شوف الأسعار الجديدة</button>
        <a href="{{ route('admin.products') }}" class="ghost">رجوع للمنتجات</a>
    </form>
    <p class="fine-print">الأسعار بتتقرّب لأقرب 5 ليرات.</p>
</section>

@if ($preview)
<section class="card list">
    @php $losing = count(array_filter($preview['rows'], fn ($r) => $r['loss'])); @endphp
    @if ($losing)<p class="note bad">انتبه: {{ $losing }} {{ $losing > 2 && $losing < 11 ? 'أحجام' : 'حجم' }} بيصير سعرها تحت الكلفة.</p>@endif
    <div class="scroll"><table class="table quiet">
        <thead><tr><th scope="col">المنتج</th><th scope="col">السعر الجديد</th><th scope="col">السعر هلأ</th></tr></thead>
        <tbody>@foreach ($preview['rows'] as $row)<tr><th scope="row">{{ $row['name'] }}<small>{{ $row['size'] }}</small></th><td data-label="الجديد"><strong>{{ number_format($row['to']) }}</strong>@if ($row['loss'])<small class="loss">تحت الكلفة</small>@endif</td><td data-label="هلأ">{{ number_format($row['from']) }}</td></tr>@endforeach</tbody>
    </table></div>
</section>
<form action="{{ route('admin.products.prices.save') }}" method="POST" class="bulk">
    @csrf<input type="hidden" name="way" value="{{ $percent < 0 ? 'down' : 'up' }}"><input type="hidden" name="by" value="{{ abs($percent) }}"><input type="hidden" name="category" value="{{ $category }}"><input type="hidden" name="seen" value="{{ $preview['seen'] }}">
    <strong>{{ $percent > 0 ? 'رفع' : 'تنزيل' }} {{ count($preview['rows']) }} سعر بنسبة {{ abs($percent) }}%</strong>
    <button type="submit" class="btn">أكّد التغيير</button>
</form>
@endif
@endsection
