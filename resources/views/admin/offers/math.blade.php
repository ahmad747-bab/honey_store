{{-- الأسعار والربح قبل العرض وبعده لكل حجم. $rows من AdminOffers::math، $names = اكتب اسم المنتج --}}
@php $money = fn ($n) => number_format($n, fmod(round((float) $n, 2), 1) ? 2 : 0); @endphp
<ul class="math">
    @foreach ($rows as $row)
        <li>
            <strong>{{ $names ? "{$row['name']}، " : '' }}{{ $row['size'] }}@if (! $row['stock'])<small class="loss">خالص</small>@endif</strong>
            <span class="was"><s>{{ $money($row['base']) }}</s> <b>{{ $money($row['price']) }}</b></span>
            <span class="{{ $row['after'] < 0 ? 'loss' : 'gain' }}">{{ $row['after'] < 0 ? 'خسارة' : 'ربح' }} <b>{{ $money(abs($row['after'])) }}</b>@if ($row['before'] > 0) <small>بدل {{ $money($row['before']) }}</small>@endif</span>
        </li>
    @endforeach
</ul>
