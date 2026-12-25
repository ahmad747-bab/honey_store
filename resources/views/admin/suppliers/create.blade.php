@extends('admin.layout')
@section('title', 'طلب توريد جديد')
@section('subtitle', $wantedName ? "بدنا: {$wantedName}" : 'اختار المورد واكتب عدد الكراتين')

@php $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0); @endphp

@section('content')
@if (! $sellers)
    <section class="card"><div class="empty"><x-admin.icon name="suppliers" :size="34" />
        <p>{{ $wantedName ? "ما في مورد عنده «{$wantedName}» بقائمة أسعاره." : 'ما في مورد عنده أسعار لسا.' }} ضيفه لقائمة مورد وبعدها اطلبه.</p>
        <a href="{{ route('admin.suppliers.list') }}" class="btn">روح للموردين</a></div></section>
@else
    <section class="card">
        <form action="{{ route('admin.suppliers.create') }}" method="GET" class="bar-form">
            @if ($wanted)<input type="hidden" name="variant" value="{{ $wanted }}">@endif
            <label for="supplier">المورد
                <select id="supplier" name="supplier" onchange="this.form.submit()">@foreach ($sellers as $i => $s)<option value="{{ $s['id'] }}" @selected($s['id'] === $supplier)>{{ $s['name'] }}@if ($s['unit'] !== null) (القطعة بـ {{ $money($s['unit']) }}{{ $i === 0 && count($sellers) > 1 ? '، الأرخص' : '' }})@endif</option>@endforeach</select>
            </label>
            <noscript><button type="submit" class="ghost">اختاره</button></noscript>
        </form>
    </section>
    <form action="{{ route('admin.suppliers.store') }}" method="POST" class="form-page wide-form"
          x-data="{ rows: @js(array_map(fn ($l) => ['n' => $l['cartons'] ?: '', 'price' => $l['price'], 'pack' => $l['pack']], $lines)), get total() { return this.rows.reduce((s, r) => s + r.n * r.price, 0) }, get pieces() { return this.rows.reduce((s, r) => s + r.n * r.pack, 0) } }">
        @csrf<input type="hidden" name="supplier" value="{{ $supplier }}">
        <section class="card list">
            <div class="scroll"><table class="table quiet supply">
                <thead><tr><th scope="col">الصنف</th><th scope="col">الموجود</th><th scope="col">كم كرتونة؟</th><th scope="col">سعر الكرتونة</th></tr></thead>
                <tbody>
                @foreach ($lines as $i => $line)
                    <tr class="{{ $line['mine'] ? 'is-current' : '' }}">
                        <th scope="row">{{ $line['name'] }}<small>{{ $line['size'] }}، الكرتونة {{ $line['pack'] }} قطعة</small></th>
                        <td><span class="{{ $line['low'] ? 'loss' : '' }}">{{ $line['stock'] ?: 'خلص' }}</span><small>{{ $line['sold'] ? "انباع {$line['sold']} بآخر شهر" : 'ما انباع بآخر شهر' }}</small></td>
                        <td data-label="كم كرتونة؟"><x-admin.number name="lines[{{ $line['id'] }}][cartons]" x-model="rows[{{ $i }}].n" value="{{ $line['cartons'] ?: '' }}" placeholder="0" aria-label="عدد كراتين {{ $line['name'] }}" />@if ($line['need'])<button type="button" class="link" @click="rows[{{ $i }}].n = {{ $line['need'] }}">بيكفي شهر: {{ $line['need'] }}</button>@endif</td>
                        <td data-label="سعر الكرتونة"><x-admin.number name="lines[{{ $line['id'] }}][price]" x-model="rows[{{ $i }}].price" value="{{ $line['price'] }}" aria-label="سعر كرتونة {{ $line['name'] }}" required /></td>
                    </tr>
                @endforeach
                </tbody>
            </table></div>
        </section>
        <section class="card do"><label for="notes">ملاحظة للمورد (اختياري)</label><textarea id="notes" name="notes" rows="2" maxlength="500">{{ old('notes') }}</textarea></section>
        <div class="bulk">
            <strong>المجموع <span x-text="total.toLocaleString('en')">0</span> ليرة، <span x-text="pieces.toLocaleString('en')">0</span> قطعة</strong>
            <button type="submit" class="btn" :disabled="! pieces">احفظ الطلب</button>
            <a href="{{ route('admin.suppliers') }}" class="ghost wide-only">إلغاء</a>
        </div>
    </form>
@endif
@endsection
