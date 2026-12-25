{{-- تتبّع الزبون لطلبه من رابط واتساب، بلا حساب. $state من OrderTracking::live وتتجدد وحدها (js/track.js) --}}
@php
    $en = app()->getLocale() === 'en';
    $t = fn (string $ar, string $english) => $en ? $english : $ar;
    $lang = $en ? 'en' : 'ar';
    $v = fn (string $file) => asset($file) . '?v=' . filemtime(public_path($file));
    $steps = [
        1 => ['pending', 'orders', 'الطلب', 'Received'], 2 => ['confirmed', 'done', 'التأكيد', 'Confirmed'], 3 => ['preparing', 'products', 'التجهيز', 'Prepared'],
        4 => ['out_for_delivery', 'couriers', 'الطريق', 'On the way'], 5 => ['delivered', 'home', 'التسليم', 'Delivered'],
    ];
    $phone = config('services.whatsapp.phone');
@endphp
<!DOCTYPE html>
<html lang="{{ $lang }}" dir="{{ $en ? 'ltr' : 'rtl' }}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex">
    <title>{{ $t("تتبّع الطلب #{$state['order']} | عسل إسراء الملكي", "Track order #{$state['order']} | Esraa Royal Honey") }}</title>
    <meta property="og:title" content="{{ $t("طلبك رقم {$state['order']} من عسل إسراء الملكي", "Your Esraa Royal Honey order {$state['order']}") }}">
    <meta property="og:description" content="{{ $t('شوف وين صار المندوب على الخريطة.', 'See where your courier is on the map.') }}">
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
    <meta name="theme-color" content="#331606">
    <link rel="preconnect" href="https://tile.openstreetmap.org">
    @include('partials.fonts')
    <link rel="stylesheet" href="{{ $v('vendor/leaflet/leaflet.css') }}">
    <link rel="stylesheet" href="{{ $v('css/admin.css') }}">
    <link rel="stylesheet" href="{{ $v('css/track.css') }}">
    @include('partials.notify-assets', ['manifest' => route('track.app', $token, false), 'appName' => $t('طلبي', 'My order')])
    <script defer src="{{ $v('vendor/leaflet/leaflet.js') }}"></script>
    <script defer src="{{ $v('js/track.js') }}"></script>
</head>
<body class="trk-page" data-track="{{ route('track.live', $token, false) }}" data-stage="{{ $state['stage'] }}" data-status="{{ $state['status'] }}">
@include('partials.bee-symbol')
<header class="trk-top night drip" data-drip-size=".7">
    <a href="{{ route('home') }}" class="brand"><span class="ring"><img src="{{ asset('images/logo.jpg') }}" alt="" width="44" height="44"></span><span><b class="gold-text">{{ $t('عسل إسراء الملكي', 'Esraa Royal Honey') }}</b><small>{{ $t('تتبّع الطلب', 'Order tracking') }}</small></span></a>
    <div class="bee-lane" aria-hidden="true"><i class="bee"><svg><use href="#bee-symbol"/></svg></i></div>
    <p class="trk-no">{{ $t('طلب', 'Order') }} <bdi>#{{ $state['order'] }}</bdi></p>
</header>

<main class="trk-main">
    <section class="trk-scene night" aria-label="{{ $t('خريطة المندوب', 'Courier map') }}">
        <div class="trk-hive" aria-hidden="true">
            @foreach ($steps as $n => [$status, $icon])<span class="trk-cell" data-step="{{ $n }}"><x-admin.icon :name="$icon" :size="30" /></span>@endforeach
            <i class="trk-orbit"><svg viewBox="0 0 64 50"><use href="#bee-symbol"/></svg></i>
        </div>
        <div class="trk-canvas" data-map></div>
        <p class="trk-chip" data-if="age" hidden><i></i><span data-t="age"></span></p>
        <button type="button" class="trk-center" data-center data-if="center" hidden aria-label="{{ $t('أعد الخريطة للمندوب', 'Center on the courier') }}"><x-admin.icon name="locate" :size="20" /></button>
    </section>

    <section class="card trk-sheet">
        <div class="trk-now" aria-live="polite">
            <p class="trk-eta" data-if="eta" @if ($state['minutes'] === null) hidden @endif><b data-t="minutes">{{ $state['minutes'] }}</b><span data-t="unit"></span></p>
            <div><h1 data-t="title">{{ $state['title'][$lang] }}</h1><p data-t="text">{{ $state['text'][$lang] }}</p></div>
        </div>

        @if ($state['status'] !== 'cancelled')
            <ol class="steps">
                @foreach ($steps as $n => [$status, , $ar, $english])<li data-step="{{ $n }}" class="{{ $n <= $state['step'] ? 'done' : '' }}"><span>{{ $t($ar, $english) }}</span><small dir="ltr" data-time="{{ $status }}">{{ $state['times']->{$status} ?? '' }}</small></li>@endforeach
            </ol>
        @endif

        <div class="box trk-courier" data-if="courier" @if (! $state['courier']) hidden @endif>
            <div class="person"><span class="avatar" aria-hidden="true" data-t="letter"></span><div><strong data-t="courier">{{ $state['courier']['name'] ?? '' }}</strong><p class="muted">{{ $t('مندوب التوصيل', 'Your courier') }}</p></div>
                <a class="trk-round" data-call href="tel:{{ $state['courier']['phone'] ?? '' }}" aria-label="{{ $t('اتصل بالمندوب', 'Call the courier') }}"><x-admin.icon name="phone" /></a>
                <a class="trk-round" data-wa href="{{ $state['courier']['whatsapp'] ?? '#' }}" target="_blank" rel="noopener" aria-label="{{ $t('راسل المندوب واتساب', 'WhatsApp the courier') }}"><x-admin.icon name="chat" /></a>
            </div>
        </div>

        <p class="go-due" data-if="due" @if (! $state['due']) hidden @endif><span>{{ $t('المبلغ عند الاستلام', 'Cash on delivery') }}</span><b><bdi data-t="due">{{ number_format($state['due']) }}</bdi> {{ $t('ليرة', 'SYP') }}</b></p>

        @unless (in_array($state['status'], ['delivered', 'cancelled'], true))
            @include('partials.notify', ['for' => 'customer', 'url' => route('track.notify', $token, false)])
        @endunless

        <details class="trk-more"><summary>{{ $t('محتويات الطلب', 'What is in the order') }}</summary>
            <ul class="go-lines">@foreach ($lines as $line)<li><b>{{ $line['qty'] }}</b> {{ $line[$lang] }}</li>@endforeach</ul>
            <p class="trk-total">{{ $t('المجموع', 'Total') }} <b>{{ number_format($total) }} {{ $t('ليرة', 'SYP') }}</b></p>
        </details>
        <a class="ghost trk-help" href="https://wa.me/{{ $phone }}?text={{ rawurlencode("مرحباً، استفسار عن الطلب رقم #{$state['order']}") }}" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />{{ $t('استفسار من المتجر', 'Ask the store') }}</a>
    </section>
</main>
<script type="application/json">{!! json_encode($state, JSON_HEX_TAG | JSON_UNESCAPED_UNICODE) !!}</script>
@include('partials.honey-drips')
</body>
</html>
