{{-- بطاقات المندوب (تنبدّل مكانها بلا إعادة تحميل). المتغيرات من CourierPortal::page --}}
@php
    use App\Support\Arabic;
    $label = fn ($o) => $o['failed'] ? 'ما تسلّم' : ($o['stage'] === 'arrived' ? 'وصلت عالعنوان' : ($o['live'] ? 'بالطريق' : ($o['stage'] === 'out_for_delivery' ? 'معك' : 'لسا بالمتجر')));
    $shop = false;
@endphp
<dl class="trio go-sum">
    <div><dt>معك هلأ</dt><dd>{{ $ready }}</dd></div>
    <div><dt>سلّمت اليوم</dt><dd>{{ $today }}</dd></div>
    <div><dt>كاش معك للمتجر</dt><dd>{{ number_format($cash) }}</dd></div>
</dl>

@forelse ($orders as $o)
    @if (! $shop && in_array($o['stage'], ['assigned', 'preparing'], true))
        @php $shop = true; @endphp
        <h2 class="go-split">ناطرينك بالمتجر</h2>
    @endif
    <section class="card go-card {{ $o['live'] ? 'is-live' : '' }}" id="order-{{ $o['order'] }}" data-id="{{ $o['id'] }}" data-order="{{ $o['order'] }}" data-first="{{ $o['first'] }}" data-name="{{ $o['name'] }}" data-due="{{ $o['due'] }}"
        @if ($o['to']) data-lat="{{ $o['to']['lat'] }}" data-lng="{{ $o['to']['lng'] }}" @endif aria-labelledby="t{{ $o['id'] }}">
        <div class="go-head">
            <x-admin.avatar :name="$o['name']" />
            <div><h2 id="t{{ $o['id'] }}">{{ $o['name'] }}</h2><small>طلب <bdi>#{{ $o['order'] }}</bdi> <span data-away></span></small></div>
            <span class="pill go-{{ $o['failed'] ? 'back' : ($o['stage'] === 'arrived' ? 'here' : ($o['live'] ? 'on' : ($o['stage'] === 'out_for_delivery' ? 'with' : 'shop'))) }}">{{ $label($o) }}</span>
        </div>

        @if ($o['live'])
            <div class="go-map" data-map-slot hidden><button type="button" class="trk-center" data-step="center" aria-label="رجّع الخريطة عليك"><x-admin.icon name="locate" :size="20" /></button></div>
        @endif

        <div class="go-place"><x-admin.icon name="pin" :size="20" /><p>{{ $o['place'] ?: 'بلا عنوان، اتصل بالزبون' }}@if ($o['details'])<small>{{ $o['details'] }}</small>@endif</p></div>
        @if ($o['failed'])<p class="said go-why"><b>{{ $o['failed']['reason'] }}</b>@if ($o['failed']['note'])، {{ $o['failed']['note'] }}@endif<small>خبّرنا المتجر {{ $o['failed']['time'] }}. خلّي الطلب معك لحتى يرد عليك.</small></p>@endif
        @if ($o['notes'])<p class="said"><b>ملاحظة الزبون:</b> {{ $o['notes'] }}</p>@endif

        <div class="go-acts">
            @if ($o['phone'])<a href="tel:{{ $o['phone'] }}"><x-admin.icon name="phone" />اتصل</a>@endif
            @if ($o['whatsapp'])<a href="{{ $o['whatsapp'] }}" target="_blank" rel="noopener"><x-admin.icon name="chat" />ابعت التتبع</a>@endif
            <a href="{{ $o['road'] }}" target="_blank" rel="noopener"><x-admin.icon name="route" />خرائط غوغل</a>
        </div>

        @php $held = $o['waits'] && in_array($o['stage'], ['assigned', 'preparing'], true); @endphp
        <p class="go-due {{ $o['due'] > 0 ? '' : ($held ? 'is-held' : 'is-paid') }}">
            @if ($o['due'] > 0)<span>بتستلم كاش</span><b>{{ number_format($o['due']) }} ليرة</b>
            @else<span>{{ $o['paid'] ? 'الطلب مدفوع' : ($held ? 'دفعته ما تأكدت لسا' : 'الدفع شام كاش للمتجر') }}</span><b>ما بتاخد كاش</b>@endif
        </p>

        <details><summary>{{ Arabic::count(array_sum(array_column($o['lines'], 'qty')), 'قطعة', 'قطعتين', 'قطع') }} بالطلب</summary>
            <ul class="go-lines">@foreach ($o['lines'] as $line)<li><b>{{ $line['qty'] }}</b> {{ $line['name'] }}، {{ $line['size'] }}</li>@endforeach</ul>
        </details>

        <div class="go-do">
            @if ($o['failed'])
                <button type="button" class="btn big" data-step="start"><x-admin.icon name="route" />رايح أجرّب مرة تانية</button>
                <button type="button" class="ghost" data-step="ask">سلّمت الطلب</button>
            @elseif ($o['stage'] === 'arrived')
                <button type="button" class="btn big" data-step="ask"><x-admin.icon name="done" />سلّمت الطلب</button>
            @elseif ($o['live'])
                <button type="button" class="btn big" data-step="arrived"><x-admin.icon name="pin" />وصلت عالعنوان</button>
                <button type="button" class="ghost" data-step="ask">سلّمت الطلب</button>
            @elseif ($o['stage'] === 'out_for_delivery')
                <button type="button" class="btn big" data-step="start"><x-admin.icon name="route" />بلّشت التوصيل</button>
                <button type="button" class="ghost" data-step="ask">سلّمت الطلب</button>
            @elseif ($o['waits'])
                <p class="said">لا تاخده هلأ: ناطرين المتجر يأكد وصول دفعته. بس تتأكد بيطلعلك زر التوصيل هون.</p>
            @else
                <button type="button" class="btn big" data-step="start"><x-admin.icon name="route" />استلمته وبلّشت التوصيل</button>
            @endif
            @if (! $o['failed'] && in_array($o['stage'], ['out_for_delivery', 'arrived'], true))
                <button type="button" class="go-miss" data-step="miss">ما قدرت سلّم</button>
            @endif
        </div>
    </section>
@empty
    <section class="card empty"><x-admin.icon name="couriers" :size="34" /><p>ما معك طلبات هلأ. أول ما المتجر يسلّمك طلب بيطلعلك هون لحاله.</p></section>
@endforelse
