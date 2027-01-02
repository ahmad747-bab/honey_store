{{-- قائمة أسعار المورد بالمرطبان: تعديل وحذف وإضافة. $prices، $sizes، $save، $add، $soft (اختياري). sell (سعر البيع) يصل من لوحة الإدارة فقط --}}
@php $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0); $live = ($soft ?? false) ? 'data-soft' : ''; @endphp
@if ($prices)
    <form action="{{ $save }}" method="POST" class="do" {{ $live }} {{ $live ? 'data-keep' : '' }}>
        @csrf
        @foreach ($prices as $price)
            @php $name = "rows[{$price['id']}]"; $sell = $price['sell'] ?? null; @endphp
            <fieldset class="size" x-data="{ price: '{{ $price['price'] }}', gone: false }" :class="gone && 'is-off'">
                <legend class="sr">{{ $price['name'] }} {{ $price['size'] }}</legend>
                <div class="size-top"><strong>{{ $price['name'] }}، {{ $price['size'] }}</strong><label class="switch"><input type="checkbox" name="{{ $name }}[remove]" value="1" x-model="gone"><span>شيله</span></label></div>
                <label class="inline-num">سعر المرطبان <x-admin.number name="{{ $name }}[price]" value="{{ $price['price'] }}" x-model="price" required /></label>
                @if ($sell > 0)<p class="profit" x-show="price > 0" :class="{{ $sell }} < price ? 'loss' : 'gain'">بينباع بـ {{ $money($sell) }}، <span x-text="{{ $sell }} < price ? 'خسارة' : 'والفرق إلك'"></span> <b x-text="Math.abs({{ $sell }} - price).toLocaleString('en', { maximumFractionDigits: 2 })"></b></p>@endif
            </fieldset>
        @endforeach
        <button type="submit" class="btn">احفظ الأسعار</button>
    </form>
@else
    <p class="muted">ما في أسعار لسا. ضيف أول صنف من تحت.</p>
@endif
<details class="hold" @if (! $prices) open @endif><summary>ضيف صنف للقائمة</summary>
    <form action="{{ $add }}" method="POST" class="do" {{ $live }}>
        @csrf
        <label for="size">الصنف</label>
        <select id="size" name="size" required><option value="">اختار المنتج والحجم</option>@foreach ($sizes as $product => $list)<optgroup label="{{ $product }}">@foreach ($list as $id => $label)<option value="{{ $id }}">{{ $product }}، {{ $label }}</option>@endforeach</optgroup>@endforeach</select>
        <label class="inline-num">سعر المرطبان <x-admin.number name="price" required /></label>
        <button type="submit" class="ghost">ضيفه</button>
    </form>
</details>
