{{--
    أصول الواجهة المشتركة لكل الصفحات: Alpine والخطوط وثيم العسل والحركات.
    يُضمَّن داخل <head> في كل صفحة، ومعه partials.site-css آخر سطر قبل </head>.
--}}
<meta name="csrf-token" content="{{ csrf_token() }}">

{{--
    انتقال المساعد بين النافذة العائمة والصفحة الكاملة (حركة من صنعنا، لا تعتمد على سرعة تحميل الصفحة):
    آخر إطار في الصفحة القديمة = أول إطار في الجديدة (المحادثة بنفس المكان والحجم)،
    ثم يكمل السكربت الحركة. hc-vt: expand (نافذة ← صفحة) أو shrink (صفحة ← نافذة).
--}}
{{-- أول رسم للصفحة ينتظر قراءة المساعد (العلامة #hc-ready بعد أنماطه) حتى لا تومض النافذة عند الوصول --}}
<link rel="expect" href="#hc-ready" blocking="render">
<style>
    html.hc-no-pagein body { animation: none !important; }
    /* أول إطار بعد الوصول: الصفحة مضبّبة (مثل آخر إطار قبل الانتقال)، ثم تصفى بالسكربت */
    html.hc-arrive-page body::after, html.hc-arrive-window body::after {
        content: ''; position: fixed; inset: 0; z-index: 99990; pointer-events: none;
        background: rgba(255, 246, 228, .26);
        -webkit-backdrop-filter: blur(14px) saturate(1.15); backdrop-filter: blur(14px) saturate(1.15);
        animation: hcBlurSafety .5s ease 3s forwards;   /* أمان: لا يبقى الضباب إن لم يعمل السكربت */
    }
    @keyframes hcBlurSafety { to { opacity: 0; } }
    html.hc-arrive-page #honey-chatbot-root.hc-page-mode { z-index: 99999; }
    html.hc-arrive-window #hc-toggle { opacity: 0; }
    html.hc-arrive-page #honey-chatbot-root.hc-page-mode #hc-window { position: fixed; top: 16px; left: 16px; right: 16px; bottom: 16px; width: auto; height: auto; }
    @media (max-width: 767px) { html.hc-arrive-page #honey-chatbot-root.hc-page-mode #hc-window { top: 10px; left: 10px; right: 10px; bottom: 10px; } }
</style>
<script>
    (function () {
        var html = document.documentElement;
        if (/SamsungBrowser/.test(navigator.userAgent)) html.classList.add('is-samsung');
        var get = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
        if (get('esraa_royal_honey_chat_open') === '1') html.classList.add('hc-boot-open');
        var vt = get('hc-vt');
        if (vt === 'expand' && /\/assistant\/?$/.test(location.pathname)) {
            html.classList.add('hc-arrive-page', 'hc-no-pagein');
            // أول إطار: المحادثة بنفس المكان الذي انتهت عنده حركة التوسيع (أرقام فقط)
            try {
                var r = JSON.parse(get('hc-rect') || 'null');
                if (r && [r.top, r.left, r.width, r.height].every(function (n) { return typeof n === 'number' && isFinite(n); })) {
                    var st = document.createElement('style');
                    st.textContent = 'html.hc-arrive-page #honey-chatbot-root.hc-page-mode #hc-window{top:' + r.top + 'px;left:' + r.left + 'px;width:' + r.width + 'px;height:' + r.height + 'px;right:auto;bottom:auto}';
                    document.head.appendChild(st);
                }
            } catch (e) {}
        }
        else if (vt === 'shrink') html.classList.add('hc-arrive-window', 'hc-no-pagein');
        else if (vt) { try { sessionStorage.removeItem('hc-vt'); } catch (e) {} }
    })();
</script>

{{-- الأيقونة ومعاينة الرابط عند مشاركته (واتساب / فيسبوك / تيليجرام) --}}
@php
    $siteDescription = app()->getLocale() === 'en'
        ? 'Natural Syrian honey and beehive products — over 30 years of royal quality. Order online and track your orders.'
        : 'عسل طبيعي سوري ومنتجات خلية النحل بجودة ملكية منذ أكثر من 30 عاماً. اطلب أونلاين وتابع طلباتك بسهولة.';
@endphp
<link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="{{ asset('favicon-32.png') }}">
<link rel="icon" type="image/png" sizes="192x192" href="{{ asset('favicon-192.png') }}">
<link rel="apple-touch-icon" href="{{ asset('apple-touch-icon.png') }}">
<meta name="theme-color" content="#f2a516">
{{-- الموقع بألوان فاتحة فقط: يمنع المتصفح من تغميقها من عنده --}}
<meta name="color-scheme" content="only light">
<meta name="description" content="{{ $siteDescription }}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="عسل إسراء الملكي — Esraa Royal Honey">
<meta property="og:title" content="عسل إسراء الملكي — Esraa Royal Honey">
<meta property="og:description" content="{{ $siteDescription }}">
<meta property="og:url" content="{{ url()->current() }}">
<meta property="og:image" content="{{ asset('images/og-image.jpg') }}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="{{ app()->getLocale() === 'en' ? 'en_US' : 'ar_SY' }}">
<meta name="twitter:card" content="summary_large_image">
@include('partials.cart-store')
<script defer src="{{ asset('vendor/alpine-3.14.1.min.js') }}"></script>
@include('partials.fonts')

<style>
    :root {
        --honey: #f2a516;
        --honey-light: #ffd361;
        --honey-deep: #b45f06;
        --brown: #3a1a06;
        --brown-dark: #22100a;
        --cream: #fff8ec;
        --ease-out: cubic-bezier(.22, 1, .36, 1);
    }

    html { scroll-behavior: smooth; }

    body {
        font-family: 'Cairo', sans-serif;
        background-color: var(--cream);
        /* نقش خلايا العسل الخفيف */
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='100'%3E%3Cpath d='M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100' fill='none' stroke='%23d97706' stroke-opacity='.07' stroke-width='1.4'/%3E%3Cpath d='M28 0L28 34L0 50L0 84L28 100L56 84L56 50L28 34' fill='none' stroke='%23d97706' stroke-opacity='.05' stroke-width='1.4'/%3E%3C/svg%3E");
        background-attachment: fixed;
        -webkit-font-smoothing: antialiased;
        animation: pageIn .6s var(--ease-out) both;
    }

    h1, h2, h3, .font-display { font-family: 'El Messiri', 'Cairo', sans-serif; }

    [x-cloak] { display: none !important; }

    /* ===== رابط "المساعد الذكي": توهج ذهبي خفيف يميزه عن باقي الروابط ===== */
    .nav-ai { position: relative; font-weight: 800; background: linear-gradient(90deg, #b45309, #f2a516, #b45309); background-size: 200% 100%;
        -webkit-background-clip: text; background-clip: text; color: transparent; animation: navAiShine 4s linear infinite; }
    .nav-ai.is-active, .nav-ai:hover { filter: drop-shadow(0 0 6px rgba(242, 165, 22, .45)); }
    @keyframes navAiShine { to { background-position: -200% 0; } }
    .nav-ai-tab .nav-icon { display: inline-block; animation: navAiTwinkle 2.6s ease-in-out infinite; }
    @keyframes navAiTwinkle { 0%, 100% { transform: scale(1) rotate(0); } 50% { transform: scale(1.18) rotate(12deg); } }
    @media (prefers-reduced-motion: reduce) { .nav-ai, .nav-ai-tab .nav-icon { animation: none; } }

    /* ===== الحساب التجاري: شريط الحالة تحت الهيدر + الشارة بجانب الاسم ===== */
    .biz-bar { position: relative; z-index: 40; border-bottom: 1px solid transparent; }
    .biz-bar--approved { background: linear-gradient(90deg, #3a1a06, #6b3410 55%, #8a4a12); color: #ffe7a8; border-color: #f2a516; }
    .biz-bar--pending  { background: linear-gradient(90deg, #fff4d6, #ffe7b0); color: #6b3410; border-color: #f5cf7a; }
    .biz-bar--rejected { background: #fff1f0; color: #8b1d1d; border-color: #f7c4c0; }
    .biz-bar-action {
        display: inline-flex; align-items: center; padding: .25rem .8rem; border-radius: 999px;
        font-size: 12px; font-weight: 800; background: rgba(255, 255, 255, .85); color: #6b3410;
        border: 1px solid rgba(242, 165, 22, .45); transition: background .15s;
    }
    .biz-bar-action:hover { background: #fff; }
    .biz-bar--rejected .biz-bar-action { background: #16a34a; color: #fff; border-color: #16a34a; }
    .biz-bar-close {
        width: 1.6rem; height: 1.6rem; border-radius: 999px; font-size: 11px; line-height: 1;
        display: inline-flex; align-items: center; justify-content: center; opacity: .7; cursor: pointer; transition: opacity .15s, background .15s;
    }
    .biz-bar-close:hover { opacity: 1; background: rgba(255, 255, 255, .2); }
    .biz-badge {
        display: inline-flex; align-items: center; gap: .2rem; padding: .05rem .45rem; border-radius: 999px;
        font-size: 10.5px; font-weight: 800; line-height: 1.5; white-space: nowrap;
    }
    .biz-badge--approved { background: linear-gradient(135deg, #f2a516, #d97706); color: #fff; box-shadow: 0 2px 6px rgba(217, 119, 6, .35); }
    .biz-badge--pending  { background: #fff4d6; color: #8a4a12; border: 1px dashed #e0a43a; }
    .biz-badge--rejected { background: #fff1f0; color: #8b1d1d; border: 1px solid #f7c4c0; }
    /* السعر التجاري: القديم مشطوب + شارة "سعرك التجاري" + سطر التوفير في السلة */
    .trade-old { color: #a8a29e; font-weight: 600; font-size: .85em; text-decoration-thickness: 1.5px; }
    .trade-tag {
        display: inline-flex; align-items: center; gap: .2rem; padding: .05rem .45rem; border-radius: 999px;
        font-size: 10px; font-weight: 800; line-height: 1.6; white-space: nowrap;
        background: linear-gradient(135deg, #f2a516, #d97706); color: #fff;
    }
    /* العروض: شريط على زاوية البطاقة + سطر تحت الاسم + شارة بجانب السعر */
    .offer-ribbon {
        position: absolute; z-index: 3; top: .75rem; inset-inline-start: .75rem; padding: .25rem .7rem; border-radius: 999px;
        font-size: 12px; font-weight: 900; color: #fff; white-space: nowrap; pointer-events: none;
        background: linear-gradient(135deg, #ef4444, #dc2626 55%, #b91c1c); box-shadow: 0 6px 16px -6px rgba(220, 38, 38, .7);
        animation: offerPulse 2.4s ease-in-out infinite;
    }
    @keyframes offerPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
    @media (prefers-reduced-motion: reduce) { .offer-ribbon { animation: none; } }
    .offer-line {
        display: inline-block; position: relative; font-size: 12px; font-weight: 800; color: #b91c1c; background: #fef2f2;
        border: 1px solid #fecaca; padding: .2rem .65rem; border-radius: 999px; transition: background .2s, border-color .2s;
    }
    .offer-line::after { content: ''; position: absolute; inset: -9px 0; }   /* مساحة لمس أكبر من السطر نفسه */
    .offer-line:hover { background: #fee2e2; border-color: #fca5a5; }
    .offer-line svg, .offer-bar svg { display: inline-block; vertical-align: -1px; width: 11px; height: 11px; }
    [dir="ltr"] .offer-line svg, [dir="ltr"] .offer-bar svg { transform: scaleX(-1); }
    /* شريط العروض تحت الهيدر: للشاشات التي لا يظهر فيها رابط العروض بالهيدر */
    .offer-bar { display: none; }
    @media (max-width: 1023px) {
        .offer-bar {
            display: flex; align-items: center; justify-content: space-between; gap: .6rem; min-height: 44px; padding: .4rem .9rem;
            color: #fff; font-size: 13px; font-weight: 800; line-height: 1.5; background: linear-gradient(135deg, #b45309, #7c2d12);
        }
        .offer-bar-go { flex: none; white-space: nowrap; padding: .2rem .7rem; border-radius: 999px; font-size: 12px; color: #5b2c0a; background: #ffe6ad; }
    }
    @media (max-width: 380px) { .offer-bar { font-size: 12px; padding-inline: .7rem; } .offer-bar-go { padding-inline: .55rem; font-size: 11.5px; } }
    .offer-tag {
        display: inline-flex; align-items: center; padding: .05rem .45rem; border-radius: 999px;
        font-size: 10px; font-weight: 800; line-height: 1.6; white-space: nowrap;
        background: linear-gradient(135deg, #ef4444, #b91c1c); color: #fff;
    }
    .offer-ends { font-size: 10.5px; font-weight: 800; color: #b91c1c; white-space: nowrap; }
    .trade-savings {
        display: flex; align-items: center; gap: .4rem; padding: .4rem .7rem; border-radius: .8rem;
        background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 12.5px; font-weight: 800;
    }

    ::selection { background: #ffdc8f; color: #3a1a06; }

    @keyframes pageIn { from { opacity: 0; } to { opacity: 1; } }

    /* ---------- شريط تقدّم التمرير ---------- */
    .scroll-progress {
        position: fixed; inset-inline: 0; top: 0; height: 3px; z-index: 90;
        transform-origin: 0 50%; transform: scaleX(0);
        background: linear-gradient(90deg, #ffd361, #f2a516, #b45f06);
        box-shadow: 0 0 10px rgba(242, 165, 22, .6);
    }
    [dir="rtl"] .scroll-progress { transform-origin: 100% 50%; }

    /* ---------- الهيدر الزجاجي ---------- */
    .site-header {
        background: rgba(255, 250, 240, .78);
        backdrop-filter: blur(14px) saturate(1.4);
        -webkit-backdrop-filter: blur(14px) saturate(1.4);
        border-bottom: 1px solid rgba(217, 119, 6, .14);
        transition: box-shadow .35s ease, background .35s ease;
    }
    .site-header.is-scrolled {
        background: rgba(255, 250, 240, .92);
        box-shadow: 0 10px 30px -12px rgba(120, 53, 15, .25);
    }
    .logo-ring {
        position: relative; border-radius: 9999px; padding: 3px;
        background: conic-gradient(from 0deg, #ffd361, #b45f06, #f2a516, #ffd361);
        animation: spin 8s linear infinite;
    }
    .logo-ring > img { animation: spin 8s linear infinite reverse; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .nav-link {
        position: relative; padding: .35rem .2rem; font-weight: 700; color: #6e350f;
        transition: color .25s ease;
    }
    .nav-link::after {
        content: ''; position: absolute; inset-inline: 0; bottom: -2px; height: 2px; border-radius: 2px;
        background: linear-gradient(90deg, #ffd361, #f2a516);
        transform: scaleX(0); transition: transform .35s var(--ease-out);
    }
    .nav-link:hover, .nav-link.is-active { color: #b45f06; }
    .nav-link:hover::after, .nav-link.is-active::after { transform: scaleX(1); }

    /* ---------- نص ذهبي لامع ---------- */
    .honey-text {
        background: linear-gradient(100deg, #ffe7a3 0%, #ffc531 30%, #fff3c4 50%, #f2a516 70%, #ffe7a3 100%);
        background-size: 220% auto;
        -webkit-background-clip: text; background-clip: text; color: transparent;
        animation: shimmer 5s linear infinite;
    }
    .honey-text-dark {
        background: linear-gradient(100deg, #86400e 0%, #cf7206 35%, #f2a516 50%, #cf7206 65%, #86400e 100%);
        background-size: 220% auto;
        -webkit-background-clip: text; background-clip: text; color: transparent;
        animation: shimmer 6s linear infinite;
    }
    @keyframes shimmer { to { background-position: -220% center; } }
    /* متصفح سامسونج بالوضع الداكن يغمّق التدرّج فتختفي الأسماء، أما اللون العادي فيقلبه لفاتح ويبقى مقروءاً */
    html.is-samsung .honey-text { background: none; color: #ffd361; animation: none; }
    html.is-samsung .honey-text-dark { background: none; color: #a4500b; animation: none; }

    /* ---------- الأزرار ---------- */
    .btn-honey {
        position: relative; overflow: hidden; isolation: isolate;
        display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
        padding: .8rem 1.6rem; border-radius: 9999px; font-weight: 800; color: #3a1a06;
        background: linear-gradient(135deg, #ffd361, #f2a516 55%, #e08a0b);
        box-shadow: 0 10px 25px -10px rgba(226, 138, 11, .8), inset 0 1px 0 rgba(255, 255, 255, .55);
        transition: transform .3s var(--ease-out), box-shadow .3s ease;
    }
    .btn-honey::before {
        content: ''; position: absolute; inset: 0; z-index: -1;
        background: linear-gradient(115deg, transparent 30%, rgba(255, 255, 255, .55) 50%, transparent 70%);
        transform: translateX(-120%); transition: transform .8s var(--ease-out);
    }
    .btn-honey:hover { transform: translateY(-2px); box-shadow: 0 16px 32px -12px rgba(226, 138, 11, .9), inset 0 1px 0 rgba(255, 255, 255, .55); }
    .btn-honey:hover::before { transform: translateX(120%); }
    .btn-honey:active { transform: translateY(0) scale(.98); }

    .btn-glass {
        display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
        padding: .8rem 1.6rem; border-radius: 9999px; font-weight: 700; color: #fff8ec;
        background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 220, 143, .45);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        transition: background .3s ease, transform .3s var(--ease-out);
    }
    .btn-glass:hover { background: rgba(255, 255, 255, .2); transform: translateY(-2px); }

    /* ---------- البطاقات ---------- */
    .card-honey {
        background: rgba(255, 255, 255, .88);
        border: 1px solid rgba(242, 165, 22, .18);
        border-radius: 1.5rem;
        box-shadow: 0 12px 30px -18px rgba(120, 53, 15, .35);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        transition: transform .45s var(--ease-out), box-shadow .45s ease, border-color .45s ease;
    }
    .card-honey:hover,
    main .grid > .bg-white:hover {
        transform: translateY(-6px);
        border-color: rgba(242, 165, 22, .5);
        box-shadow: 0 24px 45px -20px rgba(180, 95, 6, .45), 0 0 0 4px rgba(255, 211, 97, .15);
    }
    main .grid > .bg-white { transition: transform .45s var(--ease-out), box-shadow .45s ease, border-color .45s ease; }
    main .grid > .bg-white .w-40.h-40 img,
    .product-card img,
    .zoom-img img { transition: transform .8s var(--ease-out); }
    main .grid > .bg-white:hover .w-40.h-40 img,
    .product-card:hover img,
    .zoom-img:hover img,
    .card-honey:hover .zoom-img img { transform: scale(1.08); }

    .hex-badge {
        width: 3.25rem; height: 3.6rem; display: grid; place-items: center; font-size: 1.45rem;
        clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
        background: linear-gradient(145deg, #ffd361, #f2a516 60%, #cf7206);
        box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .08);
        transition: transform .5s var(--ease-out);
    }
    .card-honey:hover .hex-badge { transform: rotate(-8deg) scale(1.08); }

    /* ---------- بانر الصفحات الداكن ---------- */
    .honey-banner {
        position: relative; isolation: isolate;
        background:
            radial-gradient(ellipse at 15% 0%, rgba(255, 196, 55, .28), transparent 55%),
            radial-gradient(ellipse at 90% 100%, rgba(242, 165, 22, .22), transparent 50%),
            linear-gradient(135deg, #5a2607, #2b1405 70%);
    }
    .honey-banner::before {
        content: ''; position: absolute; inset: 0; z-index: -1; opacity: .5;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='100'%3E%3Cpath d='M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100' fill='none' stroke='%23ffc531' stroke-opacity='.12' stroke-width='1.2'/%3E%3Cpath d='M28 0L28 34L0 50L0 84L28 100L56 84L56 50L28 34' fill='none' stroke='%23ffc531' stroke-opacity='.08' stroke-width='1.2'/%3E%3C/svg%3E");
    }

    /* ---------- قطرات العسل ---------- */
    .drip { position: relative; }
    /* شكل القطرات: شريط علوي + أربع قطرات بأطوال مختلفة تتكرر أفقياً */
    :root {
        --drip-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='40'%3E%3Crect width='240' height='8'/%3E%3Cpath d='M18 6C26 6 24 14 24 20A6 6 0 0 0 36 20C36 14 34 6 42 6Z'/%3E%3Cpath d='M85 6C91 6 91 8 91 12A4 4 0 0 0 99 12C99 8 99 6 105 6Z'/%3E%3Cpath d='M137 6C146 6 143 22 143 30A7 7 0 0 0 157 30C157 22 154 6 163 6Z'/%3E%3Cpath d='M194 6C201 6 200 12 200 16A5 5 0 0 0 210 16C210 12 209 6 216 6Z'/%3E%3C/svg%3E");
    }
    .drip::after {
        content: ''; position: absolute; inset-inline: 0; bottom: -38px; height: 40px; pointer-events: none; z-index: 2;
        background: linear-gradient(180deg, #c97a0a 0%, #f2a516 40%, #ffd361 100%);
        -webkit-mask: var(--drip-mask) repeat-x top / 240px 40px;
                mask: var(--drip-mask) repeat-x top / 240px 40px;
        filter: drop-shadow(0 3px 3px rgba(120, 53, 15, .25));
    }
    /* البانرات ذات الحواف الدائرية: القطرات لا تتجاوز الزوايا */
    .drip[class*="rounded"]::after { inset-inline: 1.75rem; }
    .drip-top::before {
        content: ''; position: absolute; inset-inline: 0; top: 0; height: 40px; pointer-events: none; z-index: 3;
        background: var(--drip-top, #fff8ec);
        -webkit-mask: var(--drip-mask) repeat-x top / 240px 40px;
                mask: var(--drip-mask) repeat-x top / 240px 40px;
    }
    .falling-drop {
        position: absolute; width: 10px; height: 14px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
        background: radial-gradient(circle at 35% 35%, #ffe08a, #f2a516 60%, #b45f06);
        animation: dropFall 3.6s cubic-bezier(.55, 0, 1, .45) infinite; opacity: 0; z-index: 3;
    }
    @keyframes dropFall {
        0% { transform: translateY(0) scale(.4); opacity: 0; }
        15% { opacity: 1; transform: translateY(0) scale(1); }
        70% { opacity: 1; }
        100% { transform: translateY(70px) scale(.9); opacity: 0; }
    }

    /* ---------- النحل الطائر ---------- */
    .bees-layer { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 1; }
    .bees-layer.bees-front { z-index: 3; } /* الرئيسية: النحل قدّام الكلام */
    .bee { position: absolute; width: 38px; height: 30px; left: -60px; filter: drop-shadow(0 4px 6px rgba(0, 0, 0, .25)); }
    .bee svg { width: 100%; height: 100%; animation: beeBob .6s ease-in-out infinite alternate; }
    .bee .wing { transform-origin: 50% 90%; transform-box: fill-box; animation: flap .09s linear infinite alternate; }
    .bee-1 { top: 40%; animation: flyA 16s linear infinite; }
    .bee-2 { top: 72%; width: 28px; height: 22px; animation: flyB 21s linear infinite 4s; }
    .bee-3 { top: 24%; width: 32px; height: 26px; animation: flyA 25s linear infinite 10s; }
    @keyframes flyB {
        0% { transform: translate(0, 0); }
        30% { transform: translate(35vw, 35px); }
        60% { transform: translate(65vw, -25px); }
        100% { transform: translate(115vw, 20px); }
    }
    .bee i { font-style: normal; pointer-events: none; }

    /* 👑 الملكة: تطير للأمام (رأسها باتجاه الحركة) بهدوء ووراءها لمعة */
    .bee-queen { top: auto; bottom: 7%; width: 54px; height: 42px; left: auto; right: -90px; animation: queenFly 60s linear infinite 20s; }
    .queen-sparkle { position: absolute; right: -12px; top: 0; font-size: 12px; animation: twinkle 1.6s ease-in-out infinite; }
    @keyframes queenFly {
        0%   { transform: translate(0, 0); }
        12.5%  { transform: translate(-30vw, 14px); }
        25%  { transform: translate(-60vw, -10px); }
        37.5%  { transform: translate(-90vw, 12px); }
        50%, 100% { transform: translate(-125vw, 0); }
    }
    @keyframes twinkle { 0%, 100% { opacity: .25; transform: scale(.7); } 50% { opacity: 1; transform: scale(1.15) rotate(15deg); } }

    /* 💥 مشهد الشجار: (أ) تطير للخلف من اليسار، (ب) تطير للأمام من اليمين، يصطدمان في المنتصف،
       يهتزّان غاضبَين 💢، ثم تدير (ب) ظهرها وتبتعد كل واحدة بالاتجاه المعاكس */
    .bee-duo { top: 12%; width: 32px; height: 26px; }
    .bee-duo-a { left: -60px; animation: duoA 30s linear infinite 8s; }
    .bee-duo-b { left: calc(100% + 30px); animation: duoB 30s linear infinite 8s; }
    .bee-mad { position: absolute; top: -13px; left: 8px; font-size: 13px; opacity: 0; animation: beeMad 30s linear infinite 8s; }
    .bee-boom { position: absolute; left: 24%; top: calc(12% + 1px); width: 24px; height: 24px; margin-left: -12px; font-style: normal; font-size: 21px; line-height: 24px; text-align: center; opacity: 0; animation: beeBoom 30s linear infinite 8s; }
    @keyframes duoA {
        0%, 10.2% { left: -60px; transform: none; }
        18%  { left: calc(24% - 34px); transform: none; }
        18.6%  { left: calc(24% - 31px); transform: none; }
        19.8%  { left: calc(24% - 64px); transform: rotate(-16deg) translateY(-4px); }
        21%  { transform: rotate(10deg); }
        22.2%  { transform: rotate(-9deg) translateY(-2px); }
        23.4%  { transform: rotate(8deg); }
        24.6%  { transform: rotate(-6deg); }
        25.8%  { transform: rotate(5deg) translateY(-1px); }
        27%  { left: calc(24% - 64px); transform: none; }
        28.8%  { left: calc(24% - 72px); transform: translateY(-6px) rotate(6deg); }
        42%  { left: -90px; transform: translateY(-14px); }
        100% { left: -90px; transform: translateY(-14px); }
    }
    @keyframes duoB {
        0%   { left: calc(100% + 30px); transform: none; }
        18%  { left: calc(24% + 4px); transform: none; }
        18.6%  { left: calc(24% + 1px); transform: none; }
        19.8%  { left: calc(24% + 32px); transform: rotate(16deg) translateY(-4px); }
        21%  { transform: rotate(-10deg); }
        22.2%  { transform: rotate(9deg) translateY(-2px); }
        23.4%  { transform: rotate(-8deg); }
        24.6%  { transform: rotate(6deg); }
        25.8%  { transform: rotate(-5deg) translateY(-1px); }
        27%  { left: calc(24% + 32px); transform: scaleX(1); }
        28.2%  { transform: scaleX(-1); }
        30%  { left: calc(24% + 36px); transform: scaleX(-1) translateY(-4px); }
        43.2%  { left: calc(100% + 60px); transform: scaleX(-1) translateY(10px); }
        100% { left: calc(100% + 60px); transform: scaleX(-1) translateY(10px); }
    }
    @keyframes beeBoom {
        0%, 18.36% { opacity: 0; transform: scale(.2); }
        18.96%     { opacity: 1; transform: scale(1.45) rotate(-12deg); }
        20.4%       { opacity: 1; transform: scale(1) rotate(4deg); }
        22.2%       { opacity: 0; transform: scale(.7); }
        100%      { opacity: 0; transform: scale(.2); }
    }
    @keyframes beeMad {
        0%, 20.1% { opacity: 0; transform: scale(.4); }
        21%       { opacity: 1; transform: scale(1.3); }
        22.8%       { transform: scale(1); }
        24.6%       { transform: scale(1.25); }
        26.4%       { transform: scale(1); }
        28.2%       { transform: scale(1.2); }
        31.2%       { opacity: 1; transform: scale(1); }
        34.2%       { opacity: 0; transform: scale(.6); }
        100%      { opacity: 0; transform: scale(.4); }
    }
    @keyframes flyA {
        0% { transform: translate(0, 0); }
        25% { transform: translate(28vw, -40px); }
        50% { transform: translate(55vw, 25px); }
        75% { transform: translate(82vw, -30px); }
        100% { transform: translate(115vw, 10px); }
    }
    @keyframes beeBob { from { transform: translateY(-3px) rotate(-4deg); } to { transform: translateY(3px) rotate(4deg); } }
    @keyframes flap { from { transform: scaleY(1); } to { transform: scaleY(.35); } }

    /* ---------- الظهور عند التمرير ---------- */
    .reveal { opacity: 0; transform: translateY(28px); transition: opacity .8s var(--ease-out), transform .8s var(--ease-out); }
    .reveal.is-visible { opacity: 1; transform: none; }

    .float-slow { animation: floatY 6s ease-in-out infinite; }
    @keyframes floatY { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }

    /* ---------- الشريط السفلي ---------- */
    .bottom-nav {
        background: rgba(255, 250, 240, .86);
        backdrop-filter: blur(16px) saturate(1.5); -webkit-backdrop-filter: blur(16px) saturate(1.5);
        border: 1px solid rgba(242, 165, 22, .25);
        box-shadow: 0 18px 40px -16px rgba(90, 38, 7, .45);
    }
    .bottom-nav a, .bottom-nav button { transition: background .3s ease, color .3s ease, transform .3s var(--ease-out); }
    .bottom-nav .nav-icon { display: block; font-size: 1.25rem; line-height: 1.6rem; transition: transform .35s var(--ease-out); }
    .bottom-nav a:hover .nav-icon, .bottom-nav button:hover .nav-icon { transform: translateY(-3px) scale(1.12); }
    .bottom-nav .is-active {
        background: linear-gradient(135deg, #ffd361, #f2a516);
        color: #3a1a06; box-shadow: 0 8px 18px -8px rgba(226, 138, 11, .9);
    }
    .badge-pop { animation: badgePop .5s var(--ease-out); }
    @keyframes badgePop { 0% { transform: scale(.4); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }

    /* شريط القطع المختارة في صفحات المنتجات */
    .selection-bar {
        background: linear-gradient(135deg, rgba(58, 26, 6, .95), rgba(34, 16, 10, .95));
        border: 1px solid rgba(255, 211, 97, .35);
        box-shadow: 0 18px 40px -14px rgba(34, 16, 10, .6);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    }

    /* ---------- رسائل الحالة ---------- */
    .flash {
        display: flex; align-items: flex-start; gap: .65rem;
        padding: .9rem 1.1rem; border-radius: 1rem; font-size: .9rem; font-weight: 600; line-height: 1.7;
        border: 1px solid; animation: flashIn .45s var(--ease-out) both;
    }
    .flash-ok { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
    .flash-warn { background: #fffbeb; border-color: #fcd34d; color: #78350f; }
    .flash-error { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
    @keyframes flashIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }

    /* ---------- حقول النماذج ---------- */
    .field-label { display: block; font-size: .875rem; font-weight: 700; color: #451a03; margin-bottom: .4rem; }
    .field-input {
        width: 100%; padding: .75rem 1rem; border-radius: .85rem; font-size: .9rem;
        border: 1px solid #fde68a; background: rgba(255, 251, 235, .45); color: #1c1917;
        transition: border-color .2s ease, box-shadow .2s ease, background .2s ease;
    }
    .field-input:focus { outline: none; background: #fff; border-color: #f59e0b; box-shadow: 0 0 0 4px rgba(245, 158, 11, .15); }
    .field-input[readonly] { background: #f5f5f4; color: #78716c; cursor: not-allowed; }
    .field-hint { margin-top: .35rem; font-size: .75rem; color: rgba(146, 64, 14, .75); }

    /* ---------- خانات رمز التحقق ---------- */
    .otp-box {
        width: 3rem; height: 3.6rem; text-align: center; font-size: 1.6rem; font-weight: 800; color: #451a03;
        border-radius: .95rem; border: 2px solid #fde68a; background: #fffbeb;
        transition: border-color .2s ease, box-shadow .2s ease, transform .25s var(--ease-out), background .2s ease;
    }
    .otp-box:focus { outline: none; border-color: #f59e0b; background: #fff; box-shadow: 0 0 0 5px rgba(245, 158, 11, .18); transform: translateY(-2px); }
    .otp-box.is-filled { border-color: #f2a516; background: linear-gradient(160deg, #fff8ec, #ffefcc); }
    @media (max-width: 380px) { .otp-box { width: 2.55rem; height: 3.1rem; font-size: 1.35rem; } }
    .dev-code {
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem;
        padding: .75rem 1rem; border-radius: .95rem; font-size: .8rem; font-weight: 600; color: #78350f;
        background: repeating-linear-gradient(-45deg, #fffbeb, #fffbeb 10px, #fef3c7 10px, #fef3c7 20px);
        border: 1.5px dashed #f59e0b;
    }
    .dev-code-btn { padding: .35rem .85rem; border-radius: 999px; background: #78350f; color: #fff; font-weight: 800; font-size: .75rem; }
    .dev-code-btn:hover { background: #92400e; }

    /* ---------- صفحات الحساب ---------- */
    .account-tabs { display: flex; gap: .4rem; padding: .35rem; border-radius: 1.1rem; background: rgba(255, 255, 255, .75); border: 1px solid rgba(242, 165, 22, .25); box-shadow: 0 12px 30px -20px rgba(90, 38, 7, .5); overflow-x: auto; scrollbar-width: none; }
    .account-tabs::-webkit-scrollbar { display: none; }
    .account-tab { flex: 1 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: .4rem; padding: .65rem 1rem; border-radius: .85rem; font-size: .9rem; font-weight: 800; color: #86400e; white-space: nowrap; transition: background .25s ease, color .25s ease, transform .25s var(--ease-out); }
    .account-tab:hover { background: #fff8ec; transform: translateY(-1px); }
    .account-tab.is-active { background: linear-gradient(135deg, #ffd361, #f2a516); color: #2b1405; box-shadow: 0 10px 20px -12px rgba(226, 138, 11, .95); }
    .status-pill { display: inline-flex; align-items: center; gap: .35rem; padding: .25rem .7rem; border-radius: 999px; font-size: .75rem; font-weight: 800; white-space: nowrap; }
    .order-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: .35rem; }
    .order-step { position: relative; text-align: center; font-size: .68rem; font-weight: 700; color: #a8a29e; }
    .order-step .dot { width: 1.75rem; height: 1.75rem; margin: 0 auto .3rem; display: grid; place-items: center; border-radius: 999px; background: #f5f5f4; border: 2px solid #e7e5e4; font-size: .8rem; transition: all .3s ease; }
    .order-step::before { content: ''; position: absolute; top: .85rem; inset-inline-end: 50%; width: 100%; height: 3px; background: #e7e5e4; z-index: 0; }
    .order-step:first-child::before { display: none; }
    .order-step .dot { position: relative; z-index: 1; }
    .order-step.is-done { color: #86400e; }
    .order-step.is-done .dot { background: linear-gradient(145deg, #ffd361, #f2a516); border-color: #f2a516; color: #2b1405; }
    .order-step.is-done::before { background: linear-gradient(90deg, #ffd361, #f2a516); }
    .order-step.is-current .dot { box-shadow: 0 0 0 5px rgba(242, 165, 22, .22); animation: stepPulse 2s ease-in-out infinite; }
    @keyframes stepPulse { 50% { box-shadow: 0 0 0 9px rgba(242, 165, 22, .08); } }

    /* الشاشات الكبيرة: لا يوجد شريط سفلي (من 768 فأكثر)، فننزل العناصر العائمة إلى الأسفل */
    @media (min-width: 768px) {
        #honey-chatbot-root { bottom: 24px !important; }
        .selection-bar-wrap { bottom: 24px !important; }
    }

    /* احترام تفضيل تقليل الحركة */
    @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
        .reveal { opacity: 1; transform: none; }
        .bees-layer, .falling-drop { display: none; }
    }
</style>

<script>
    // زر اللغة: يبدّل الواجهة فوراً ويحفظ الاختيار في الخادم (جلسة + كوكي) ليبقى عند التنقل.
    // الصفحات التي نصوصها من الخادم (data-server-lang) تُعاد تحميلها باللغة الجديدة.
    window.toggleSiteLang = function (current) {
        const next = current === 'ar' ? 'en' : 'ar';
        const url = @js(url('/lang')) + '/' + next;
        if (document.documentElement.hasAttribute('data-server-lang')) {
            window.location.href = url;
            return current;
        }
        fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' }).catch(() => {});
        return next;
    };

    (function () {
        // إظهار العناصر بتدرّج عند الوصول إليها أثناء التمرير
        function setupReveal() {
            const selectors = '[data-reveal], main .grid > *, main > section:not(.fixed), main > div:not(.fixed)';
            const items = Array.from(document.querySelectorAll(selectors))
                .filter(el => !el.classList.contains('reveal') && getComputedStyle(el).position !== 'fixed' && !el.closest('[data-no-reveal]'));

            if (!('IntersectionObserver' in window)) return;

            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        observer.unobserve(entry.target);
                    }
                });
            // يكفي أول 40 بكسل من العنصر. النسبة (8% مثلاً) لا تتحقق أبداً لشبكة أطول من الشاشة بكثير، فتبقى مخفية على الجوال
            }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });

            items.forEach((el) => {
                const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
                const index = Math.max(0, siblings.indexOf(el));
                el.classList.add('reveal');
                el.style.transitionDelay = (Math.min(index % 4, 3) * 90) + 'ms';
                observer.observe(el);
            });
        }

        // ظل الهيدر وشريط تقدّم التمرير
        function setupScroll() {
            const header = document.querySelector('.site-header');
            const bar = document.querySelector('.scroll-progress');
            const onScroll = () => {
                const y = window.scrollY;
                if (header) header.classList.toggle('is-scrolled', y > 8);
                if (bar) {
                    const max = document.documentElement.scrollHeight - window.innerHeight;
                    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
                }
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }

        document.addEventListener('DOMContentLoaded', setupScroll);
        // بعد تهيئة Alpine حتى تشمل العناصر المولّدة بـ x-for
        document.addEventListener('alpine:initialized', () => requestAnimationFrame(setupReveal));
    })();
</script>

@include('partials.honey-drips')
@include('partials.address-picker-assets')
