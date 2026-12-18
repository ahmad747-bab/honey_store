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
        .drips { position: fixed; top: 0; inset-inline: 0; height: 2.75rem; pointer-events: none;
            background: radial-gradient(circle at 10% 0, #f2a516 0 1.1rem, transparent 1.15rem), radial-gradient(circle at 28% 0, #f2a516 0 .7rem, transparent .75rem),
                        radial-gradient(circle at 47% 0, #f2a516 0 1.4rem, transparent 1.45rem), radial-gradient(circle at 66% 0, #f2a516 0 .8rem, transparent .85rem),
                        radial-gradient(circle at 84% 0, #f2a516 0 1.2rem, transparent 1.25rem);
            opacity: .9; }
        .brand { margin-top: 2.25rem; font-size: .8rem; color: rgba(255, 239, 204, .45); }
        @keyframes bob { 50% { transform: translateY(-8px) rotate(-3deg); } }
        @keyframes glow { 50% { box-shadow: 0 0 0 14px rgba(255, 211, 97, .06); } }
        @keyframes fly { 0%, 100% { transform: translate(0, 0) rotate(-8deg); } 25% { transform: translate(-14px, -10px) rotate(6deg); } 50% { transform: translate(-6px, 8px) rotate(-4deg); } 75% { transform: translate(8px, -6px) rotate(8deg); } }
        @media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important; transition: none !important; } }
    </style>
</head>
<body>
    <div class="drips" aria-hidden="true"></div>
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
