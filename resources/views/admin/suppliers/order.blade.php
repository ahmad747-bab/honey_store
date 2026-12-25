{{-- طلب توريد واحد وخطوته التالية. $order من AdminSuppliers::order، $query --}}
@php
    use App\Support\Arabic;
    $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0);
    $flow = ['sent' => 0, 'priced' => 1, 'answered' => 1, 'received' => 2][$order['status']] ?? -1;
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
        <div class="box">
            @if ($order['notified'])
                <p><strong>الطلب عنده، وناطرين جوابه</strong></p>
                <p class="rings"><x-admin.icon name="bell" :size="18" />التنبيهات شغّالة بجواله، فما في داعي لواتساب إلا إذا تأخر.</p>
            @else
                <p><strong>ابعتله الطلب، وهو بيجاوب بنفسه</strong></p>
                <p class="muted">بيفتح الرابط بلا حساب، وأول ما يجاوب بترن اللوحة وبيطلع جوابه هون.</p>
            @endif
            <p class="links">
                <a href="{{ $order['whatsapp'] }}" class="{{ $order['notified'] ? 'ghost' : 'btn' }}" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />ابعت الطلبية بواتساب</a>
                <button type="button" class="ghost" data-copy="{{ $order['url'] }}">انسخ الرابط</button>
                <a href="{{ $order['view'] }}" class="ghost" target="_blank" rel="noopener">شوف صفحته</a>
            </p>
            @include('admin.suppliers.link-hint', ['reachable' => $order['reachable'], 'online' => $order['online']])
        </div>
        <details class="hold"><summary>جاوبك بالتلفون؟ سجّل جوابه إنت</summary>
            <h3>شو جاوب المورد؟</h3>
            @if ($order['phone'])<p class="links"><a href="tel:{{ $order['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $order['phone'] }}</span></a></p>@endif
            @include('supplier.answer-form', ['action' => route('admin.suppliers.answer', $order['id']), 'button' => 'سجّل الجواب', 'asked' => 'طلبتها بـ', 'soft' => true])
        </details>
    @elseif ($order['status'] === 'priced')
        <p class="said"><b>{{ $order['supplier'] }}</b> جاوب من صفحته وطالب سعر تاني. إذا ناسبك وافق، وإذا لأ ألغي الطلب من تحت.</p>
        <ul class="lines">
            @foreach ($order['lines'] as $line)
                <li>@if ($line['image'])<img src="{{ $line['image'] }}" alt="" width="50" height="50" loading="lazy">@endif
                    <div><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong>
                        @if ($line['answer'] === 'unavailable')<small>مو متوفر عنده</small>
                        @else<small>{{ Arabic::jars($line['quantity']) }}{{ $line['sell'] > 0 ? '، المرطبان بينباع بـ ' . $money($line['sell']) : '' }}</small>@endif</div>
                    @if ($line['answer'] !== 'unavailable')<b class="{{ $line['price'] > $line['asked'] ? 'loss' : '' }}">{{ $money($line['price']) }}@if ($line['price'] != $line['asked'])<small>بدل {{ $money($line['asked']) }}</small>@endif</b>@endif</li>
            @endforeach
        </ul>
        <form action="{{ route('admin.suppliers.accept', $order['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="btn big">موافق على السعر</button></form>
    @elseif ($order['status'] === 'answered')
        <p class="muted">{{ $order['by'] === 'supplier' ? 'المورد جاوب بنفسه من صفحته.' : 'الجواب مسجّل بإيدك.' }}</p>
        {{-- سعر وافق عليه الأدمن بنفسه: ما في داعي ينبّهه عليه مرة تانية --}}
        @if ($order['total'] != $order['asked'] && ! ($order['by'] === 'supplier' && in_array('other_price', array_column($order['lines'], 'answer'), true)))<p class="said">المجموع بعد الجواب <b>{{ $money($order['total']) }}</b> بدل {{ $money($order['asked']) }}. إذا ما ناسبك ألغي الطلب من تحت.</p>@endif
        <form action="{{ route('admin.suppliers.receive', $order['id']) }}" method="POST" class="do" data-soft data-keep
              x-data="{ ship: '', rows: @js(array_map(fn ($l) => ['arrived' => $l['quantity'], 'good' => $l['quantity'], 'price' => $l['price'], 'sell' => $l['sell']], $coming)),
                        cost(r) { const all = this.rows.filter((x) => +x.good > 0), value = all.reduce((s, x) => s + x.arrived * x.price, 0), paid = r.arrived * r.price; return +r.good > 0 ? (paid + (value ? (+this.ship || 0) * paid / value : 0)) / r.good : 0; } }">
            @csrf
            <h3>وصلت البضاعة؟</h3>
            @foreach ($coming as $i => $line)
                <fieldset class="size">
                    <legend class="sr">{{ $line['name'] }} {{ $line['size'] }}</legend>
                    <p class="size-top"><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong></p>
                    <p class="muted">متفقين على {{ Arabic::jars($line['quantity']) }}، المرطبان بـ {{ $money($line['price']) }}</p>
                    <div class="pair-in">
                        <label>كم مرطبان وصل؟<x-admin.number name="lines[{{ $line['id'] }}][arrived]" value="{{ $line['quantity'] }}" x-model="rows[{{ $i }}].arrived" x-on:change="rows[{{ $i }}].good = rows[{{ $i }}].arrived" required /></label>
                        <label>كم واحد سليم؟<x-admin.number name="lines[{{ $line['id'] }}][good]" value="{{ $line['quantity'] }}" x-model="rows[{{ $i }}].good" required /></label>
                    </div>
                    <p class="profit" x-show="cost(rows[{{ $i }}]) > 0" :class="rows[{{ $i }}].sell > 0 && cost(rows[{{ $i }}]) > rows[{{ $i }}].sell ? 'loss' : 'gain'">كلفة المرطبان <b x-text="cost(rows[{{ $i }}]).toLocaleString('en', { maximumFractionDigits: 2 })"></b>، {{ $line['sell'] > 0 ? 'وبينباع بـ ' . $money($line['sell']) : 'وما إلو سعر بيع لسا' }}</p>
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
                        @elseif ($line['good'] !== null)وصل {{ Arabic::jars($line['arrived']) }}{{ $line['good'] < $line['arrived'] ? '، السليم منهم ' . number_format($line['good']) : '' }}، كلفة المرطبان {{ $line['cost'] !== null ? $money($line['cost']) : '—' }}
                        @else{{ Arabic::jars($line['quantity']) }} @endif
                    </small></div>
                    @if ($line['answer'] !== 'unavailable')<b>{{ $money(($line['arrived'] ?? $line['quantity']) * $line['price']) }}</b>@endif</li>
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
