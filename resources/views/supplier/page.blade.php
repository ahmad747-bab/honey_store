{{-- صفحة المورد: طلبات التوريد وأسعاره، من رابط خاص بلا حساب. المتغيرات من AdminSuppliers::portal --}}
@php
    use App\Support\Arabic;
    $money = fn ($n) => number_format($n, fmod((float) $n, 1) ? 2 : 0);
    $waiting = count(array_filter($orders, fn ($o) => $o['status'] === 'sent'));
    $said = [
        'priced'    => 'سعرك صار عند المتجر، وأول ما يوافق بيطلعلك هون.',
        'answered'  => 'متفقين عالطلبية. جهّزها وابعتها للمتجر.',
        'received'  => 'المتجر استلم البضاعة، يعطيك العافية.',
        'cancelled' => 'هالطلب انلغى، ما في داعي تجهّزه.',
    ];
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>طلبات التوريد | عسل إسراء الملكي</title>
    <meta property="og:title" content="طلب توريد من عسل إسراء الملكي">
    <meta property="og:description" content="افتح الرابط وجاوب على الطلب، بلا تسجيل.">
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
    <meta name="theme-color" content="#331606">
    <meta name="color-scheme" content="only light">
    @include('partials.fonts')
    <link rel="stylesheet" href="{{ asset('css/admin.css') }}?v={{ filemtime(public_path('css/admin.css')) }}">
    @include('partials.notify-assets', ['manifest' => route('supplier.app', $token, false), 'appName' => 'توريد إسراء'])
    <script defer src="{{ asset('js/numbers.js') }}?v={{ filemtime(public_path('js/numbers.js')) }}"></script>
    <script defer src="{{ asset('vendor/alpine-3.14.1.min.js') }}"></script>
</head>
<body class="sup" data-stamp="{{ $stamp }}">
@include('partials.bee-symbol')
<header class="sup-top night drip" data-drip-size=".7">
    <div class="sup-in">
        <div class="sup-row">
        <div class="brand"><span class="ring"><img src="{{ asset('images/logo.jpg') }}" alt="" width="50" height="50"></span><span><b class="gold-text">عسل إسراء الملكي</b><small>طلبات التوريد</small></span></div>
        <div class="bee-lane" aria-hidden="true"><i class="bee"><svg><use href="#bee-symbol"/></svg></i></div>
        </div>
        <h1 class="gold-text">أهلين {{ $person }}</h1>
        <p>{{ $waiting ? Arabic::count($waiting, 'طلب', 'طلبين', 'طلبات') . ' بدو جوابك' : 'ما في شي ناطر جوابك هلأ. أي طلب جديد بيطلعلك هون.' }}</p>
    </div>
</header>
<main class="sup-in sup-main">
    <button type="button" class="note sup-new" id="new" hidden onclick="location.reload()">في شي جديد من المتجر. اكبس لتشوفه</button>
    @if (session('done'))<div class="note" role="status"><x-admin.icon name="done" /><span>{{ session('done') }}</span></div>@endif
    @if ($errors->any())<div class="note bad" role="alert"><span>{{ $errors->first() }}</span></div>@endif

    @include('partials.notify', ['for' => 'supplier', 'url' => route('supplier.notify', $token, false)])

    @foreach ($orders as $order)
        <section class="card panel-in" id="order-{{ $order['id'] }}" aria-labelledby="t{{ $order['id'] }}">
            <div class="panel-head"><h2 id="t{{ $order['id'] }}">طلبية <bdi>#{{ $order['id'] }}</bdi><small>{{ $order['date'] }}</small></h2><span class="pill sp-{{ $order['status'] }}">{{ $order['label'] }}</span></div>
            @if ($order['notes'])<p class="said"><b>ملاحظة المتجر:</b> {{ $order['notes'] }}</p>@endif
            @if ($order['status'] === 'sent')
                @include('supplier.answer-form', ['action' => route('supplier.answer', [$token, $order['id']]), 'button' => 'ابعت جوابي للمتجر', 'asked' => 'السعر المطلوب'])
            @else
                <p class="{{ $order['status'] === 'answered' ? 'effect' : 'said' }}">{{ $said[$order['status']] }}</p>
                <ul class="lines">
                    @foreach ($order['lines'] as $line)
                        <li>@if ($line['image'])<img src="{{ $line['image'] }}" alt="" width="50" height="50" loading="lazy">@endif
                            <div><strong>{{ $line['name'] }}، {{ $line['size'] }}</strong><small>{{ $line['answer'] === 'unavailable' ? 'مو متوفر' : Arabic::jars($line['quantity']) . '، المرطبان بـ ' . $money($line['price']) }}</small></div>
                            @if ($line['answer'] !== 'unavailable')<b>{{ $money($line['quantity'] * $line['price']) }}</b>@endif</li>
                    @endforeach
                </ul>
                @if ($order['total'] > 0)<dl class="totals"><div class="grand"><dt>المجموع</dt><dd>{{ $money($order['total']) }} ليرة</dd></div></dl>@endif
            @endif
        </section>
    @endforeach

    <details class="card sup-prices" @if (! $orders || ! $prices) open @endif>
        <summary><h2>أسعارك بالمرطبان</h2></summary>
        <div class="panel-in"><p class="muted">المتجر بيشوف هالأسعار لما يجهّز طلب جديد. عدّلها وقت ما بدك.</p>
        @include('supplier.prices-form', ['save' => route('supplier.prices', $token), 'add' => route('supplier.price', $token)])</div>
    </details>
</main>
@include('partials.honey-drips')
<script>
// طلب جديد أو موافقة من المتجر: الصفحة تتجدد وحدها، وإذا المورد عم يكتب يطلعله زر بدل ما يضيع شغله
(() => {
    let typing = false, asking = false;
    addEventListener('input', () => { typing = true; });
    const look = async () => {
        if (document.hidden || asking) return;
        asking = true;
        try {
            const res = await fetch(@js(route('supplier.stamp', $token)), { cache: 'no-store' });
            if (res.ok && await res.text() !== document.body.dataset.stamp) {
                if (typing) document.getElementById('new').hidden = false; else location.reload();
            }
        } catch { /* الاتصال مقطوع: المحاولة الجاية بعد شوي */ }
        asking = false;
    };
    setInterval(look, 5000);
    document.addEventListener('visibilitychange', look);
})();
</script>
</body>
</html>
