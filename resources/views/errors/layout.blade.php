{{--
    قالب صفحات الأخطاء: مستقل تماماً (بدون قاعدة بيانات أو جلسة أو JavaScript)
    حتى يظهر حتى لو كان الخطأ في القاعدة نفسها.
    الأقسام: code, icon, title_ar, title_en, message_ar, message_en, actions (اختياري)
--}}
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <title>@yield('code') — @yield('title_ar') | عسل إسراء الملكي</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;700;800&family=El+Messiri:wght@700&display=swap" rel="stylesheet">
    <style>
        *, *::before, *::after { box-sizing: border-box; }
        html, body { margin: 0; min-height: 100%; }
        body {
            min-height: 100vh; display: grid; place-items: center; padding: 1.5rem;
            font-family: 'Cairo', system-ui, sans-serif; color: #fff8ec;
            background:
                url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='96' viewBox='0 0 56 96'%3E%3Cpath d='M28 0l28 16v32L28 64 0 48V16z M28 64l28 16v32 M28 64L0 80v32' fill='none' stroke='%23ffd361' stroke-opacity='.07' stroke-width='1.5'/%3E%3C/svg%3E"),
                radial-gradient(ellipse at top, #6e350f 0%, #3a1a06 55%, #22100a 100%);
            overflow-x: hidden;
        }
        .card { position: relative; width: 100%; max-width: 34rem; text-align: center; padding: 2.5rem 1.75rem 2rem; }
        .jar { position: relative; width: 8.5rem; height: 8.5rem; margin: 0 auto 1.25rem; display: grid; place-items: center; font-size: 4.5rem; }
        .jar::before {
            content: ''; position: absolute; inset: 0;
            clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
            background: linear-gradient(145deg, #ffd361, #f2a516 55%, #b45f06);
            box-shadow: 0 0 0 8px rgba(255, 211, 97, .12);
            animation: glow 3s ease-in-out infinite;
        }
        .jar span { position: relative; animation: bob 3.2s ease-in-out infinite; }
        .bee { position: absolute; top: -.5rem; inset-inline-end: -1.5rem; font-size: 2rem; animation: fly 6s ease-in-out infinite; }
        .code {
            font-family: 'El Messiri', 'Cairo', serif; font-weight: 700; font-size: clamp(4rem, 16vw, 7rem); line-height: 1; margin: 0;
            background: linear-gradient(180deg, #ffe9a8, #f2a516 60%, #cf7206); -webkit-background-clip: text; background-clip: text; color: transparent;
            filter: drop-shadow(0 6px 18px rgba(242, 165, 22, .35));
        }
        h1 { font-family: 'El Messiri', 'Cairo', serif; font-size: clamp(1.5rem, 5vw, 2.1rem); margin: .5rem 0 .25rem; color: #ffe9a8; }
        .en { direction: ltr; font-size: .95rem; color: rgba(255, 239, 204, .65); margin: 0 0 1rem; }
        p.msg { font-size: 1.02rem; line-height: 1.9; color: rgba(255, 248, 236, .88); margin: 0; }
        p.msg-en { direction: ltr; font-size: .85rem; line-height: 1.7; color: rgba(255, 239, 204, .55); margin: .35rem 0 0; }
        .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: .75rem; margin-top: 2rem; }
        .btn {
            display: inline-flex; align-items: center; gap: .45rem; padding: .8rem 1.5rem; border-radius: 999px;
            font-weight: 800; font-size: .95rem; text-decoration: none; transition: transform .25s ease, box-shadow .25s ease, background .25s ease;
        }
        .btn-honey { color: #2b1405; background: linear-gradient(135deg, #ffd361, #f2a516); box-shadow: 0 12px 28px -10px rgba(242, 165, 22, .8); }
        .btn-ghost { color: #ffe9a8; border: 1.5px solid rgba(255, 211, 97, .45); background: rgba(255, 255, 255, .04); }
        .btn:hover { transform: translateY(-2px); }
        .btn-ghost:hover { background: rgba(255, 211, 97, .12); }
        /* قطرات عسل متحركة أعلى الصفحة (CSS فقط) */
        .drips { position: fixed; top: 0; inset-inline: 0; height: 0; pointer-events: none; z-index: 5; }
        .drips .bar { position: absolute; inset-inline: 0; top: 0; height: 9px;
            background: linear-gradient(100deg, transparent 0, rgba(255,246,200,.6) 50%, transparent 100%) -260px 0 / 240px 100% no-repeat,
                        linear-gradient(180deg, #c97a0a, #f2a516 65%, #ffc94d);
            animation: shine 6s linear infinite; }
        .tear { position: absolute; top: 7px; inset-inline-start: var(--x); width: var(--w); margin-inline-start: calc(var(--w) / -2); }
        .tear::before { content: ""; position: absolute; top: -3px; left: 50%; width: calc(var(--w) * 2.2); height: 8px; transform: translateX(-50%); background: #f2a516;
            -webkit-mask: radial-gradient(circle at 0 100%, transparent 6.5px, #000 7px) left / 50% 100% no-repeat, radial-gradient(circle at 100% 100%, transparent 6.5px, #000 7px) right / 50% 100% no-repeat;
                    mask: radial-gradient(circle at 0 100%, transparent 6.5px, #000 7px) left / 50% 100% no-repeat, radial-gradient(circle at 100% 100%, transparent 6.5px, #000 7px) right / 50% 100% no-repeat; }
        .tear .stem { position: absolute; top: 0; left: 0; width: 100%; height: var(--len); transform-origin: top; border-radius: 0 0 999px 999px;
            background: linear-gradient(90deg, #c97a0a, #f2a516 45%, #ffc94d 70%, #f2a516); animation: stem var(--dur) cubic-bezier(.45,0,.7,1) var(--delay) infinite; }
        .tear .bulb { position: absolute; left: 50%; top: calc(var(--len) - var(--w) * .55); width: calc(var(--w) * 1.18); height: calc(var(--w) * 1.18); margin-left: calc(var(--w) * -.59); border-radius: 50%;
            background: radial-gradient(circle at 35% 30%, #fff4c9 0 14%, #ffc94d 38%, #f2a516 68%, #c97a0a); animation: bulb var(--dur) cubic-bezier(.45,0,.7,1) var(--delay) infinite; }
        .tear .fall { position: absolute; left: 50%; top: calc(var(--len) * 1.3 + var(--w) * .3); width: calc(var(--w) * .8); height: calc(var(--w) * 1.05); margin-left: calc(var(--w) * -.4);
            border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; background: radial-gradient(circle at 35% 30%, #fff4c9 0 12%, #ffc94d 40%, #f2a516 70%, #c97a0a); opacity: 0;
            animation: fall var(--dur) linear var(--delay) infinite; }
        @keyframes shine { to { background-position: calc(100% + 260px) 0, 0 0; } }
        @keyframes stem { 0% { transform: scaleY(.55); } 58% { transform: scaleY(1); } 70% { transform: scaleY(1.3); } 72% { transform: scaleY(.6); animation-timing-function: cubic-bezier(.2,.9,.3,1.4); } 100% { transform: scaleY(.55); } }
        @keyframes bulb { 0% { transform: translateY(calc(var(--len) * -.45)) scale(.82); } 58% { transform: translateY(0) scale(1); } 70% { transform: translateY(calc(var(--len) * .3)) scale(1.12, 1.2); } 72% { transform: translateY(calc(var(--len) * -.4)) scale(.78); animation-timing-function: cubic-bezier(.2,.9,.3,1.4); } 100% { transform: translateY(calc(var(--len) * -.45)) scale(.82); } }
        @keyframes fall { 0%, 69.5% { opacity: 0; transform: translateY(0) scale(.6); } 71% { opacity: 1; transform: translateY(2px) scale(1); animation-timing-function: cubic-bezier(.55,0,1,.45); } 86% { opacity: .9; } 100% { opacity: 0; transform: translateY(70px) scale(.75,.9); } }
        .brand { margin-top: 2.25rem; font-size: .8rem; color: rgba(255, 239, 204, .45); }
        @keyframes bob { 50% { transform: translateY(-8px) rotate(-3deg); } }
        @keyframes glow { 50% { box-shadow: 0 0 0 14px rgba(255, 211, 97, .06); } }
        @keyframes fly { 0%, 100% { transform: translate(0, 0) rotate(-8deg); } 25% { transform: translate(-14px, -10px) rotate(6deg); } 50% { transform: translate(-6px, 8px) rotate(-4deg); } 75% { transform: translate(8px, -6px) rotate(8deg); } }
        @media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important; transition: none !important; } }
    </style>
</head>
<body>
    <div class="drips" aria-hidden="true">
        <span class="bar"></span>
        @php $seed = 23; $rnd = function () use (&$seed) { $seed = ($seed * 9301 + 49297) % 233280; return $seed / 233280; }; @endphp
        @for ($i = 0; $i < 16; $i++)
            @php $dur = round(5.5 + $rnd() * 5, 2); @endphp
            <span class="tear" style="--x: {{ round(($i + .2 + $rnd() * .6) / 16 * 100, 2) }}%; --len: {{ (int) round(12 + $rnd() * 24) }}px; --w: {{ (int) round(9 + $rnd() * 7) }}px; --dur: {{ $dur }}s; --delay: -{{ round($rnd() * $dur, 2) }}s"><i class="stem"></i><i class="bulb"></i>@if ($rnd() > .4)<i class="fall"></i>@endif</span>
        @endfor
    </div>
    <main class="card">
        <div class="jar" aria-hidden="true"><span>@yield('icon')</span><i class="bee">🐝</i></div>
        <p class="code">@yield('code')</p>
        <h1>@yield('title_ar')</h1>
        <p class="en">@yield('title_en')</p>
        <p class="msg">@yield('message_ar')</p>
        <p class="msg-en">@yield('message_en')</p>

        <div class="actions">
            @hasSection('actions')
                @yield('actions')
            @else
                <a class="btn btn-honey" href="{{ url('/') }}">🏡 الصفحة الرئيسية <small>· Home</small></a>
                <a class="btn btn-ghost" href="{{ url('/honey-types') }}">🍯 أنواع العسل</a>
            @endif
        </div>
        <p class="brand">عسل إسراء الملكي — Esraa Royal Honey</p>
    </main>
</body>
</html>
