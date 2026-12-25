{{-- طلب توريد واحد وخطوته التالية. $order من AdminSuppliers::order، $query --}}
@php
    use App\Support\Arabic;
    $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0);
    $cartons = fn (int $n) => Arabic::count($n, 'كرتونة', 'كرتونتين', 'كراتين');
    $flow = ['sent' => 0, 'answered' => 1, 'received' => 2][$order['status']] ?? -1;
    $coming = array_values(array_filter($order['lines'], fn ($l) => $l['answer'] !== 'unavailable'));
@endphp
<div class="panel-in" data-panel="{{ $order['id'] }}">
    <a href="{{ route('admin.suppliers', $query) }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>
    <div class="panel-head"><h2>{{ $order['supplier'] }} <bdi>#{{ $order['id'] }}</bdi></h2><span class="pill sp-{{ $order['status'] }}">{{ $order['label'] }}</span></div>

    @if ($flow >= 0)
        <ol class="steps">@foreach (['انبعت', 'جاوب', 'وصل'] as $i => $step)<li class="{{ $i <= $flow ? 'done' : '' }}"><span>{{ $step }}</span><small>{{ $order['dates'][$step] ?? '' }}</small></li>@endforeach</ol>
    @endif
    @if ($order['notes'])<p class="said"><b>ملاحظتك:</b> {{ $order['notes'] }}</p>@endif

    @if ($order['status'] === 'sent')
        <p class="links">
            @if ($order['whatsapp'])<a href="{{ $order['whatsapp'] }}" class="btn" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />ابعت الطلبية بواتساب</a>@endif
            @if ($order['phone'])<a href="tel:{{ $order['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $order['phone'] }}</span></a>@endif
        </p>
        <form action="{{ route('admin.suppliers.answer', $order['id']) }}" method="POST" class="do" data-soft data-keep>
            @csrf
            <h3>شو جاوب المورد؟</h3>
            @foreach ($order['lines'] as $line)
                <fieldset class="size" x-data="{ said: 'agreed' }">
                    <legend class="sr">{{ $line['name'] }} {{ $line['size'] }}</legend>
                    <p class="size-top"><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong></p>
                    <p class="muted">{{ $cartons($line['cartons']) }} × {{ $line['pack'] }} قطعة، طلبتها بـ {{ $money($line['asked']) }} للكرتونة</p>
                    <div class="chips">
                        @foreach (['agreed' => 'موافق', 'other_price' => 'سعر تاني', 'unavailable' => 'مو متوفر'] as $value => $label)
                            <label><input type="radio" name="answers[{{ $line['id'] }}][answer]" value="{{ $value }}" x-model="said" @checked($value === 'agreed') required><span>{{ $label }}</span></label>
                        @endforeach
                    </div>
                    <label x-show="said === 'other_price'" style="display: none" class="inline-num">سعر الكرتونة عنده <x-admin.number name="answers[{{ $line['id'] }}][price]" x-bind:disabled="said !== 'other_price'" x-bind:required="said === 'other_price'" /></label>
                </fieldset>
            @endforeach
            <button type="submit" class="btn big">سجّل الجواب</button>
        </form>
    @elseif ($order['status'] === 'answered')
        @if ($order['total'] != $order['asked'])<p class="said">المجموع بعد الجواب <b>{{ $money($order['total']) }}</b> بدل {{ $money($order['asked']) }}. إذا ما ناسبك ألغي الطلب من تحت.</p>@endif
        <form action="{{ route('admin.suppliers.receive', $order['id']) }}" method="POST" class="do" data-soft data-keep
              x-data="{ ship: '', rows: @js(array_map(fn ($l) => ['cartons' => $l['cartons'], 'good' => $l['cartons'] * $l['pack'], 'price' => $l['price'], 'sell' => $l['sell']], $coming)),
                        cost(r) { const all = this.rows.filter((x) => +x.good > 0), value = all.reduce((s, x) => s + x.cartons * x.price, 0), paid = r.cartons * r.price; return +r.good > 0 ? (paid + (value ? (+this.ship || 0) * paid / value : 0)) / r.good : 0; } }">
            @csrf
            <h3>وصلت البضاعة؟</h3>
            @foreach ($coming as $i => $line)
                <fieldset class="size">
                    <legend class="sr">{{ $line['name'] }} {{ $line['size'] }}</legend>
                    <p class="size-top"><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong></p>
                    <p class="muted">متفقين على {{ $cartons($line['cartons']) }} × {{ $line['pack'] }} قطعة بـ {{ $money($line['price']) }} للكرتونة</p>
                    <div class="pair-in">
                        <label>كراتين وصلت<x-admin.number name="lines[{{ $line['id'] }}][cartons]" value="{{ $line['cartons'] }}" x-model="rows[{{ $i }}].cartons" x-on:change="rows[{{ $i }}].good = rows[{{ $i }}].cartons * {{ $line['pack'] }}" required /></label>
                        <label>قطع صالحة<x-admin.number name="lines[{{ $line['id'] }}][good]" value="{{ $line['cartons'] * $line['pack'] }}" x-model="rows[{{ $i }}].good" required /></label>
                    </div>
                    <p class="profit" x-show="cost(rows[{{ $i }}]) > 0" :class="rows[{{ $i }}].sell > 0 && cost(rows[{{ $i }}]) > rows[{{ $i }}].sell ? 'loss' : 'gain'">كلفة القطعة <b x-text="cost(rows[{{ $i }}]).toLocaleString('en', { maximumFractionDigits: 2 })"></b>، {{ $line['sell'] > 0 ? 'وبتنباع بـ ' . $money($line['sell']) : 'وما إلها سعر بيع لسا' }}</p>
                </fieldset>
            @endforeach
            <label class="inline-num">أجرة الشحن للطلبية كلها <x-admin.number name="shipping" x-model="ship" placeholder="0" /></label>
            <button type="submit" class="btn big">استلمت، زيدهم للمخزون</button>
        </form>
    @else
        <ul class="lines">
            @foreach ($order['lines'] as $line)
                <li>@if ($line['image'])<img src="{{ $line['image'] }}" alt="" width="50" height="50" loading="lazy">@endif
                    <div><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong><small>
                        @if ($line['answer'] === 'unavailable')مو متوفر عنده
                        @elseif ($line['good'] !== null)وصل {{ Arabic::count($line['good'], 'قطعة', 'قطعتين', 'قطع') }} صالحة من {{ $line['arrived'] * $line['pack'] }}، كلفة القطعة {{ $line['cost'] !== null ? $money($line['cost']) : '—' }}
                        @else{{ $cartons($line['cartons']) }} × {{ $line['pack'] }} قطعة @endif
                    </small></div>
                    @if ($line['answer'] !== 'unavailable')<b>{{ $money(($line['arrived'] ?? $line['cartons']) * $line['price']) }}</b>@endif</li>
            @endforeach
        </ul>
    @endif

    <dl class="totals">
        @if ($order['shipping'] > 0)<div><dt>الشحن</dt><dd>{{ $money($order['shipping']) }}</dd></div>@endif
        <div class="grand"><dt>{{ $order['status'] === 'received' ? 'المجموع المدفوع' : 'المجموع' }}</dt><dd>{{ $money($order['total']) }} ليرة</dd></div>
    </dl>

    @if ($flow === 0 || $flow === 1)
        <details class="hold cancel"><summary>إلغاء طلب التوريد</summary>
            <form action="{{ route('admin.suppliers.cancel', $order['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="ghost danger">نعم، ألغي الطلب</button></form>
        </details>
    @endif
</div>
