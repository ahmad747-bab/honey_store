{{-- تفاصيل طلب واحد وخطوته التالية. $order من AdminOrders::find، $couriers، $query --}}
@php
    use App\Services\Admin\AdminOrders;
    $needsPayment = $order['payment'] === 'waiting' && $order['status'] !== 'cancelled';
    $nextLabel = ['preparing' => 'بلّش التجهيز', 'out_for_delivery' => 'سلّمه للمندوب', 'delivered' => 'وصل للزبون'][$order['next']] ?? null;
@endphp
<div class="panel-in" data-panel="{{ $order['id'] }}">
    <a href="{{ route('admin.orders', $query) }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>

    <div class="panel-head">
        <h2>الطلب <bdi>#{{ $order['id'] }}</bdi></h2>
        @if ($order['late'])<span class="late">متأخر</span>@endif
        <span class="pill st-{{ $order['status'] }}">{{ $order['label'] }}</span>
        <a href="{{ route('admin.orders.invoice', $order['id']) }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="print" :size="18" />الفاتورة</a>
    </div>

    @if ($order['status'] !== 'cancelled')
        <ol class="steps">
            @foreach ($order['steps'] as $step)<li class="{{ $step['done'] ? 'done' : '' }}"><span>{{ $step['label'] }}</span><small>{{ $step['time'] }}</small></li>@endforeach
        </ol>
    @endif

    @if ($order['failed'])@include('admin.orders.failed')@endif
    @if ($order['refund'])@include('admin.orders.refund')@endif

    <div class="box">
        <div class="person"><x-admin.avatar :name="$order['name']" /><div>
        <p class="box-top"><strong>{{ $order['name'] }}</strong>@if ($order['type'])<span class="tag">{{ $order['type'] }}</span>@endif<small>{{ $order['nth'] === 1 ? 'أول طلب إله' : 'طلبه رقم ' . $order['nth'] }}</small></p>
        <p>{{ $order['address'] }}</p>
        </div></div>
        @if ($order['details'])<p>{{ $order['details'] }}</p>@endif
        @if ($order['recipient'])<p><b>بيستلمه غيره:</b> {{ $order['recipient'] }}</p>@endif
        @if ($order['notes'])<p><b>ملاحظة الزبون:</b> {{ $order['notes'] }}</p>@endif
        <p class="links">
            @if ($order['phone'])<a href="tel:{{ $order['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $order['phone'] }}</span></a>@endif
            @if ($order['whatsapp'])<a href="{{ $order['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />واتساب</a>@endif
            @if ($order['map'])<a href="{{ $order['map'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="pin" :size="18" />الخريطة</a>@endif
        </p>
    </div>

    <ul class="lines">
        @foreach ($order['lines'] as $line)
            <li>@if ($line['image'])<img src="{{ $line['image'] }}" alt="" width="50" height="50" loading="lazy">@endif<div><strong>{{ $line['name'] }}</strong><small>{{ $line['size'] }} × {{ $line['qty'] }}</small></div><b>{{ number_format($line['sum']) }}</b></li>
        @endforeach
    </ul>

    <dl class="totals">
        @if ($order['discount'] > 0)<div><dt>خصم خليتي</dt><dd dir="ltr">-{{ number_format($order['discount']) }}</dd></div>@endif
        @if ($order['deliveryFee'] !== null)<div><dt>التوصيل</dt><dd>{{ $order['deliveryFee'] > 0 ? number_format($order['deliveryFee']) : 'مجاني' }}</dd></div>@endif
        <div class="grand"><dt>الإجمالي</dt><dd>{{ number_format($order['total']) }} ليرة</dd></div>
        <div><dt>الدفع</dt><dd>@if ($order['payment'] !== 'waiting'){{ $order['method'] }} @endif @if ($order['payment'] !== 'cash')@include('admin.orders.pay', ['payment' => $order['payment'], 'sent' => $order['sent'], 'refund' => $order['refund']])@endif</dd></div>
    </dl>

    @if ($order['transfer'])@include('admin.orders.transfer', ['transfer' => $order['transfer']])@endif

    @if ($order['next'])
        <form action="{{ route('admin.orders.advance', $order['id']) }}" method="POST" class="do" data-soft id="advance">
            @csrf<input type="hidden" name="from" value="{{ $order['status'] }}">
            @if ($order['next'] === 'out_for_delivery')
                <label for="courier">مين المندوب؟</label>
                <select id="courier" name="courier" required>
                    <option value="">اختار المندوب</option>
                    @foreach ($couriers as $courier)<option value="{{ $courier['id'] }}" @selected($courier['id'] === $order['courierId'])>{{ $courier['name'] }} (معه {{ $courier['open'] }})</option>@endforeach
                </select>
                @if (! $couriers)<p class="hint">ما في مندوبين لسا.</p>@endif
            @endif
            @if ($needsPayment && $order['next'] !== 'delivered')
                @php $start = $order['next'] === 'preparing'; @endphp
                <div class="owes" role="alert"><x-admin.icon name="alert" :size="24" /><p><strong>{{ $order['sent'] ? 'تأكد من التحويل بحسابك' : 'دفعة شام كاش ما تأكدت لسا' }}</strong>شيّك إذا وصلك {{ number_format($order['total']) }} ليرة من {{ $order['name'] }} قبل ما {{ $start ? 'تبلّش التجهيز' : 'يطلع الطلب من المتجر، لأنه المندوب ما بياخد منه كاش' }}.</p></div>
                <button type="submit" name="paid" value="1" class="btn big">وصلت الدفعة، {{ $nextLabel }}</button>
                <button type="submit" name="unpaid" value="1" class="ghost">{{ $nextLabel }} والدفعة بعدين</button>
            @else
                <button type="submit" class="{{ $order['failed'] ? 'ghost' : 'btn big' }}">{{ $nextLabel }}</button>
            @endif
        </form>
    @endif

    @if ($needsPayment && ! in_array($order['next'], ['preparing', 'out_for_delivery'], true))
        <form action="{{ route('admin.orders.payment', $order['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="ghost">وصلت دفعة شام كاش</button></form>
    @endif

    @if ($order['sent'] && $order['status'] !== 'cancelled')
        <form action="{{ route('admin.orders.payment.missing', $order['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="ghost danger">ما لقيت التحويل، خبّر الزبون</button></form>
    @endif

    @if ($order['status'] === 'out_for_delivery')
        <form action="{{ route('admin.orders.courier', $order['id']) }}" method="POST" class="do inline" data-soft>
            @csrf<label for="courier">المندوب</label>
            <select id="courier" name="courier" required>
                <option value="">اختار المندوب</option>
                @foreach ($couriers as $courier)<option value="{{ $courier['id'] }}" @selected($courier['id'] === $order['courierId'])>{{ $courier['name'] }} (معه {{ $courier['open'] }})</option>@endforeach
            </select>
            <button type="submit" class="ghost">{{ $order['courierId'] ? 'بدّل' : 'عيّن' }}</button>
        </form>
    @endif

    @if ($order['road'])
        @include('admin.orders.road', ['road' => $order['road']])
    @endif

    @if ($order['open'])
        <details class="hold cancel" id="cancel-order">
            <summary>إلغاء الطلب</summary>
            <form action="{{ route('admin.orders.cancel', $order['id']) }}" method="POST" class="do" data-soft>
                @csrf<input type="hidden" name="from" value="{{ $order['status'] }}">
                <fieldset><legend>شو السبب؟</legend>
                    @foreach (AdminOrders::CANCEL_REASONS as $reason)<label class="choice"><input type="radio" name="reason" value="{{ $reason }}" required> {{ $reason }}</label>@endforeach
                </fieldset>
                @if ($order['payment'] === 'paid')<p class="hint">الزبون دافع {{ number_format($order['total']) }} ليرة. بعد الإلغاء رجّعله المبلغ، واكبس «رجّعت المبلغ» ليوصله خبر.</p>
                @elseif ($order['sent'])<p class="hint">الزبون قال إنه حوّل. بعد الإلغاء شيّك حسابك: إذا وصل المبلغ رجّعله ياه.</p>@endif
                <button type="submit" class="ghost danger">ألغِ الطلب ورجّع الكمية للمخزون</button>
            </form>
        </details>
    @endif

    <details class="history">
        <summary>سجل الطلب</summary>
        <ul>@foreach ($order['events'] as $event)<li><b>{{ $event['label'] }}</b> <span>{{ $event['by'] }}، {{ $event['time'] }}</span>@if ($event['reason'])<small>{{ $event['reason'] }}</small>@endif</li>@endforeach</ul>
    </details>
</div>
