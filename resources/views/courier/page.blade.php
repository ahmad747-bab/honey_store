{{-- صفحة المندوب من رابطه الخاص، بلا حساب. المتغيرات من CourierPortal::page، والحركة كلها في js/courier.js --}}
@php $v = fn (string $file) => asset($file) . '?v=' . filemtime(public_path($file)); @endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex">
    <title>طلبات التوصيل | عسل إسراء الملكي</title>
    <meta property="og:title" content="طلبات التوصيل، عسل إسراء الملكي">
    <meta property="og:description" content="افتح الرابط لتشوف طلباتك وتبلّش التوصيل، بلا تسجيل.">
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
    <meta name="theme-color" content="#331606">
    <meta name="color-scheme" content="only light">
    <link rel="preconnect" href="https://tile.openstreetmap.org">
    @include('partials.fonts')
    <link rel="stylesheet" href="{{ $v('vendor/leaflet/leaflet.css') }}">
    <link rel="stylesheet" href="{{ $v('css/admin.css') }}">
    <link rel="stylesheet" href="{{ $v('css/track.css') }}">
    @include('partials.notify-assets', ['manifest' => route('courier.app', $token, false), 'appName' => 'توصيل إسراء'])
    <script defer src="{{ $v('vendor/leaflet/leaflet.js') }}"></script>
    <script defer src="{{ $v('js/track.js') }}"></script>
    <script defer src="{{ $v('js/courier.js') }}"></script>
</head>
<body class="sup go" data-base="{{ route('courier.page', $token, false) }}">
@include('partials.bee-symbol')
<header class="sup-top night drip" data-drip-size=".7">
    <div class="sup-in">
        <div class="sup-row">
            <div class="brand"><span class="ring"><img src="{{ asset('images/logo.jpg') }}" alt="" width="50" height="50"></span><span><b class="gold-text">عسل إسراء الملكي</b><small>طلبات التوصيل</small></span></div>
            <div class="bee-lane" aria-hidden="true"><i class="bee"><svg><use href="#bee-symbol"/></svg></i></div>
        </div>
        <h1 class="gold-text">أهلين {{ $name }}</h1>
        <p>اكبس «بلّشت التوصيل» وقت تتوجه، والزبون بيشوفك جاي عالخريطة.</p>
    </div>
</header>
<div class="sup-in go-notes" id="notes" aria-live="polite"></div>
<div class="sup-in go-ring">@include('partials.notify', ['for' => 'courier', 'url' => route('courier.notify', $token, false)])</div>
<main class="sup-in sup-main" id="orders">@include('courier.orders')</main>

<aside class="go-bar" id="live" aria-label="مشاركة الموقع" hidden>
    <i class="go-dot" aria-hidden="true"></i>
    <p><b></b><small></small></p>
    <button type="button" class="ghost" data-step="allow" hidden>اسمح بالموقع</button>
    <button type="button" class="ghost" data-step="stop">وقّف</button>
</aside>

<dialog id="give" aria-labelledby="give-title">
    <div class="ask">
        <h2 id="give-title">تأكيد التسليم</h2>
        <p class="give-cash">قبضت الكاش من <span data-name></span>؟<b><span data-sum></span> ليرة</b></p>
        <p class="give-paid">الطلب وصل لإيد <span data-name></span>؟ ما في كاش تستلمه.</p>
        <div class="ask-end"><button type="button" class="btn big" data-step="give">إي، سلّمت الطلب</button><button type="button" class="ghost" data-close>لسا</button></div>
    </div>
</dialog>

<dialog id="miss" aria-labelledby="miss-title">
    <form class="ask" method="dialog">
        <h2 id="miss-title">ليش ما قدرت تسلّم؟</h2>
        <p>منخبّر المتجر و<span data-name></span>، وبيضل الطلب معك لحتى يرد عليك المتجر.</p>
        <div class="go-reasons">
            @foreach (\App\Services\Delivery\FailedDelivery::REASONS as $key => [$reason])<label class="choice"><input type="radio" name="reason" value="{{ $key }}" required> {{ $reason }}</label>@endforeach
        </div>
        <label for="miss-note" class="sr">ملاحظة للمتجر</label>
        <input id="miss-note" name="note" class="field" maxlength="200" placeholder="بدك تضيف شي؟ مثلاً: قال تعا بكرا العصر" autocomplete="off">
        <div class="ask-end"><button type="submit" class="btn big" data-step="fail">خبّر المتجر</button><button type="button" class="ghost" data-close>رجوع</button></div>
    </form>
</dialog>

<dialog id="gps" aria-labelledby="gps-title">
    <div class="ask">
        <h2 id="gps-title">الموقع مسكّر</h2>
        <div class="why-denied">
            <p>الزبون ما رح يشوفك عالخريطة لحتى تسمح للصفحة بالموقع:</p>
            <ul class="go-how">
                <li><b>آيفون:</b> اكبس <bdi>aA</bdi> جنب عنوان الصفحة، بعدها «إعدادات الموقع»، وخلّي الموقع «سماح».</li>
                <li><b>أندرويد:</b> اكبس القفل جنب عنوان الصفحة، بعدها «الأذونات»، وشغّل الموقع.</li>
                <li>وتأكد إنه الـ <bdi>GPS</bdi> شغّال بالجوال نفسه.</li>
            </ul>
        </div>
        <p class="why-insecure">هالرابط ما بيقدر يستعمل الموقع. افتح الرابط اللي وصلك عالواتساب، لازم يبلّش بـ <bdi>https</bdi>.</p>
        <div class="ask-end"><button type="button" class="btn big" data-step="retry">جرّب مرة تانية</button><button type="button" class="ghost" data-step="blind">كمّل بلا خريطة</button></div>
    </div>
</dialog>

<script type="application/json" id="state">{!! json_encode(['stamp' => $stamp, 'live' => $live, 'ids' => array_column($orders, 'order')], JSON_HEX_TAG | JSON_UNESCAPED_UNICODE) !!}</script>
@include('partials.honey-drips')
</body>
</html>
