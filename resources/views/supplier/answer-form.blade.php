{{-- جواب المورد على طلب توريد: من صفحته، أو يسجّله الأدمن. $order، $action، $button، $asked (وصف السعر المطلوب)، $soft (اختياري) --}}
@php use App\Support\Arabic; $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0); @endphp
<form action="{{ $action }}" method="POST" class="do" @if ($soft ?? false) data-soft data-keep @endif
      x-data="{ busy: false, rows: @js(array_map(fn ($l) => ['said' => 'agreed', 'price' => '', 'n' => $l['quantity'], 'asked' => $l['asked']], $order['lines'])),
                get total() { return this.rows.reduce((s, r) => s + (r.said === 'unavailable' ? 0 : r.n * (r.said === 'other_price' ? +r.price || 0 : r.asked)), 0) } }" @submit="setTimeout(() => busy = true)" @pageshow.window="busy = false">
    @csrf
    @foreach ($order['lines'] as $i => $line)
        <fieldset class="size">
            <legend class="sr">{{ $line['name'] }} {{ $line['size'] }}</legend>
            <div class="size-top">@if ($line['image'])<img src="{{ $line['image'] }}" alt="" width="50" height="50" class="cover">@endif
                <div><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong><p class="muted"><b>{{ Arabic::jars($line['quantity']) }}</b>، {{ $asked }} {{ $money($line['asked']) }} للمرطبان</p></div></div>
            <div class="chips">
                @foreach (['agreed' => 'موافق', 'other_price' => 'سعر تاني', 'unavailable' => 'مو متوفر'] as $value => $label)
                    <label><input type="radio" name="answers[{{ $line['id'] }}][answer]" value="{{ $value }}" x-model="rows[{{ $i }}].said" @checked($value === 'agreed') required><span>{{ $label }}</span></label>
                @endforeach
            </div>
            <label x-show="rows[{{ $i }}].said === 'other_price'" style="display: none" class="inline-num">سعر المرطبان الجديد <x-admin.number name="answers[{{ $line['id'] }}][price]" x-model="rows[{{ $i }}].price" x-bind:disabled="rows[{{ $i }}].said !== 'other_price'" x-bind:required="rows[{{ $i }}].said === 'other_price'" /></label>
        </fieldset>
    @endforeach
    <p class="sum-line">المجموع <b><span x-text="total.toLocaleString('en')">{{ $money($order['total']) }}</span> ليرة</b></p>
    <button type="submit" class="btn big" :disabled="busy">{{ $button }}</button>
</form>
