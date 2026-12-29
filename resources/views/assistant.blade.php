{{--
    صفحة "مساعد إسراء الذكي" الكاملة: نفس محادثة النافذة العائمة (partials.chatbot-widget بوضع page)
    + اقتراحات حسب الموضوع + سلتك مباشرة + آخر طلب. الانتقال من/إلى النافذة بحركة View Transitions.
--}}
@php
    $locale = app()->getLocale();
    $statuses = config('store.order_statuses');
    $promptGroups = [
        ['icon' => '🍯', 'ar' => 'اختار عسلك', 'en' => 'Pick your honey', 'items' => [
            ['شو أنسب عسل للسعال؟', 'Which honey is best for a cough?'],
            ['بدي عسل للطاقة والرياضة', 'I want honey for energy and sport'],
            ['شو الفرق بين السدر والجبلي؟', 'What is the difference between Sidr and Mountain honey?'],
            ['شو بيناسب الأطفال؟', 'What suits children?'],
        ]],
        ['icon' => '🎁', 'ar' => 'هدايا ومناسبات', 'en' => 'Gifts & occasions', 'items' => [
            ['اقترحلي هدية عسل بحدود 10,000 ليرة', 'Suggest a honey gift around 10,000 SYP'],
            ['بدي تشكيلة صغيرة للتجربة', 'I want a small tasting selection'],
        ]],
        ['icon' => '📦', 'ar' => 'سلتي وطلباتي', 'en' => 'Cart & orders', 'items' => [
            ['شو بسلتي؟', "What's in my cart?"],
            ['وين طلبي؟', 'Where is my order?'],
            ['بدي الغي طلبي', 'Cancel my order'],
            ['خدني على عناويني', 'Take me to my addresses'],
        ]],
        ['icon' => '🔥', 'ar' => 'العروض', 'en' => 'Offers', 'items' => [
            ['شو العروض الحالية؟', 'What offers do you have?'],
            ['شو أرخص عسل بكل حجم؟', 'Cheapest honey in each size?'],
        ]],
    ];
    $stripPrompts = [$promptGroups[0]['items'][0], $promptGroups[2]['items'][1], $promptGroups[1]['items'][0], $promptGroups[3]['items'][0], $promptGroups[2]['items'][0], $promptGroups[0]['items'][2]];
    $orderStep = $latestOrder ? (int) ($statuses[$latestOrder['status']]['step'] ?? 0) : 0;
@endphp
<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}" x-data="{ lang: '{{ $locale }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'مساعد إسراء الذكي | عسل إسراء الملكي' : 'Esraa AI Assistant | Esraa Royal Honey'">مساعد إسراء الذكي | عسل إسراء الملكي</title>
    @include('partials.head-assets')
    <style>
        /* ===================== الهيرو: "خلية ذكية" ===================== */
        .ai-hero { padding: clamp(22px, 4vw, 40px) 0 clamp(30px, 4vw, 46px); overflow: hidden; }
        .ai-shimmer { position: absolute; inset: 0; z-index: -1; pointer-events: none;
            background: linear-gradient(105deg, transparent 35%, rgba(255, 214, 120, .16) 48%, rgba(255, 236, 180, .28) 50%, rgba(255, 214, 120, .16) 52%, transparent 65%);
            background-size: 250% 100%; animation: aiSweep 7s ease-in-out infinite; mix-blend-mode: screen; }
        @keyframes aiSweep { 0% { background-position: 130% 0; } 60%, 100% { background-position: -30% 0; } }
        .ai-pollen span { position: absolute; bottom: -10px; width: 6px; height: 6px; border-radius: 50%; background: radial-gradient(circle, #ffe08a, #f2a516); opacity: 0; animation: aiPollen linear infinite; }
        @keyframes aiPollen { 0% { transform: translateY(0) scale(.6); opacity: 0; } 15% { opacity: .9; } 100% { transform: translateY(-260px) translateX(20px) scale(1); opacity: 0; } }

        .ai-orb { position: relative; width: clamp(108px, 14vw, 156px); aspect-ratio: 1; flex-shrink: 0; }
        .ai-orb-glow { position: absolute; inset: -34%; border-radius: 50%; background: radial-gradient(circle, rgba(255, 196, 55, .5), rgba(255, 196, 55, 0) 62%); animation: aiBreathe 3.6s ease-in-out infinite; }
        @keyframes aiBreathe { 0%, 100% { transform: scale(.92); opacity: .75; } 50% { transform: scale(1.06); opacity: 1; } }
        .ai-orb-ring { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(from 0deg, #fff3c4, #f2a516, #b45309, rgba(180, 83, 9, 0), #ffd361, #fff3c4);
            -webkit-mask: radial-gradient(circle, transparent 60%, #000 61.5%, #000 66%, transparent 67.5%); mask: radial-gradient(circle, transparent 60%, #000 61.5%, #000 66%, transparent 67.5%);
            animation: aiSpin 7s linear infinite; }
        .ai-orb-ring.is-slow { inset: -9%; opacity: .45; animation-duration: 16s; animation-direction: reverse; }
        @keyframes aiSpin { to { transform: rotate(360deg); } }
        .ai-orb-core { position: absolute; inset: 15%; clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
            background: linear-gradient(150deg, #ffe08a, #f2a516 50%, #b45309); display: grid; place-items: center; }
        .ai-orb-core img { width: 82%; height: 82%; object-fit: cover; clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%); }
        .ai-orbit { position: absolute; inset: -6%; animation: aiSpin 9s linear infinite; }
        .ai-orbit span { position: absolute; top: -4px; left: 50%; font-size: clamp(18px, 2.2vw, 24px); transform: translateX(-50%) rotate(90deg); filter: drop-shadow(0 3px 4px rgba(0, 0, 0, .35)); }

        .ai-kicker { display: inline-flex; align-items: center; gap: .45rem; padding: .3rem .85rem; border-radius: 999px; font-size: 12.5px; font-weight: 800;
            color: #ffe7a8; background: rgba(255, 255, 255, .08); border: 1px solid rgba(255, 214, 120, .35); backdrop-filter: blur(6px); }
        .ai-typed { color: #ffd361; }
        .ai-caret { display: inline-block; width: 2px; height: 1em; margin-inline-start: 2px; background: #ffd361; vertical-align: -2px; animation: aiBlink 1s steps(2) infinite; }
        @keyframes aiBlink { 50% { opacity: 0; } }
        .ai-pill { display: inline-flex; align-items: center; gap: .4rem; padding: .42rem .85rem; border-radius: 999px; font-size: 13px; font-weight: 800; color: #fff3d6;
            background: linear-gradient(135deg, rgba(255, 255, 255, .12), rgba(255, 255, 255, .04)); border: 1px solid rgba(255, 214, 120, .3); backdrop-filter: blur(6px);
            transition: transform .3s var(--ease-out), border-color .3s ease, background .3s ease; }
        .ai-pill:hover { transform: translateY(-2px); border-color: rgba(255, 214, 120, .7); background: rgba(255, 214, 120, .14); }
        .ai-stat { text-align: center; padding: .9rem 1.1rem; border-radius: 18px; background: rgba(255, 255, 255, .06); border: 1px solid rgba(255, 214, 120, .22); }
        .ai-stat b { display: block; font-size: 22px; line-height: 1.2; }
        .ai-stat span { font-size: 11.5px; font-weight: 700; color: #ffe7a8; }

        /* ===================== التخطيط: اقتراحات | المحادثة | سلتك ===================== */
        .ai-layout { display: grid; gap: 18px; grid-template-columns: minmax(0, 1fr); margin-top: 26px; padding-bottom: 28px; }
        .ai-stage { height: clamp(540px, calc(100dvh - 118px), 920px); min-width: 0; }
        @media (min-width: 1024px) { .ai-layout { grid-template-columns: minmax(0, 1fr) 300px; } }
        @media (min-width: 1280px) { .ai-layout { grid-template-columns: 270px minmax(0, 1fr) 300px; } }
        .ai-side { display: none; }
        @media (min-width: 1280px) { .ai-left { display: flex; } }
        @media (min-width: 1024px) { .ai-right { display: flex; } }
        .ai-side { flex-direction: column; gap: 14px; position: sticky; top: 92px; align-self: start; max-height: calc(100dvh - 110px); overflow-y: auto; scrollbar-width: thin; padding: 2px; }

        .ai-card { position: relative; border-radius: 24px; padding: 16px; background: linear-gradient(180deg, #fffdf7, #fff6e4);
            border: 1px solid rgba(242, 165, 22, .25); box-shadow: 0 18px 40px -26px rgba(120, 53, 15, .45); }
        .ai-card h3 { display: flex; align-items: center; gap: .5rem; font-family: 'El Messiri', 'Cairo', sans-serif; font-size: 17px; font-weight: 700; color: #6b3410; margin-bottom: .6rem; }
        .ai-prompt { position: relative; width: 100%; text-align: start; display: block; padding: .5rem .7rem; padding-inline-start: 1.6rem; border-radius: 12px;
            font-size: 13px; font-weight: 700; color: #57311a; transition: background .2s ease, transform .25s var(--ease-out), color .2s ease; cursor: pointer; }
        .ai-prompt::before { content: ''; position: absolute; inset-inline-start: .55rem; top: 50%; width: .55rem; height: .62rem; transform: translateY(-50%);
            clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: linear-gradient(145deg, #ffd361, #f2a516 60%, #cf7206); transition: transform .3s var(--ease-out); }
        .ai-prompt:hover { background: #fff1cf; color: #3a1a06; transform: translateX(-3px); }
        [dir="ltr"] .ai-prompt:hover { transform: translateX(3px); }
        .ai-prompt:hover::before { transform: translateY(-50%) rotate(90deg) scale(1.2); }

        .ai-cart-item { display: flex; align-items: center; gap: .6rem; padding: .45rem 0; border-bottom: 1px dashed #f3e3bd; }
        .ai-cart-item:last-child { border-bottom: 0; }
        .ai-cart-item img { width: 38px; height: 38px; border-radius: 10px; object-fit: cover; border: 1px solid #f3e3bd; }
        .ai-btn { display: inline-flex; align-items: center; justify-content: center; gap: .35rem; padding: .55rem .9rem; border-radius: 999px; font-size: 13px; font-weight: 800; transition: transform .2s ease, filter .2s ease; cursor: pointer; }
        .ai-btn:hover { transform: translateY(-1px); filter: brightness(1.04); }
        .ai-btn-gold { color: #3a1a06; background: linear-gradient(135deg, #ffd361, #f2a516); box-shadow: 0 8px 18px -8px rgba(226, 138, 11, .8); }
        .ai-btn-ghost { color: #86400e; background: #fff; border: 1px solid #fcd34d; }
        .ai-progress { height: 8px; border-radius: 999px; background: #f6e7c4; overflow: hidden; }
        .ai-progress i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #f2a516, #16a34a); }
        .ai-note { font-size: 11.5px; line-height: 1.7; color: #8a6a3f; }

        /* الموبايل والتابلت: شريط اقتراحات أفقي + شريط سلة صغير */
        .ai-strip { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 8px; scrollbar-width: none; }
        .ai-strip::-webkit-scrollbar { display: none; }
        .ai-strip button { flex-shrink: 0; padding: .45rem .85rem; border-radius: 999px; font-size: 12.5px; font-weight: 800; color: #6b3410; background: #fff; border: 1px solid #f5d58f; white-space: nowrap; }
        @media (min-width: 1280px) { .ai-strip { display: none; } }
        @media (max-width: 1023px) { .ai-stage { height: calc(100dvh - 168px); min-height: 480px; } }
        /* الموبايل: اللوحة تنتهي فوق الشريط السفلي تماماً (الهيدر ≈65 + الاقتراحات ≈60 + الشريط ≈100) */
        @media (max-width: 767px) { .ai-stage { height: calc(100dvh - 238px); min-height: 430px; } .ai-layout { margin-top: 14px; padding-bottom: 104px; } }

        @media (prefers-reduced-motion: reduce) { .ai-shimmer, .ai-pollen span, .ai-orb-ring, .ai-orbit, .ai-orb-glow { animation: none !important; } }
    </style>
    @include('partials.site-css')
</head>
<body class="text-gray-800">

    @include('partials.site-header', ['subtitleAr' => 'مساعد إسراء الذكي', 'subtitleEn' => 'Esraa AI Assistant'])

    <main>
        {{-- ===== الهيرو ===== --}}
        <section class="ai-hero honey-banner drip text-white" style="--drip: #2b1405" data-no-reveal>
            <div class="ai-shimmer" aria-hidden="true"></div>
            <div class="absolute inset-0 overflow-hidden" aria-hidden="true">
                @include('partials.bees')
                <div class="ai-pollen">
                    @foreach ([[8, 9, 0], [22, 12, 2.5], [38, 10, 5], [57, 13, 1.2], [71, 11, 3.8], [86, 9.5, 6.2], [94, 12.5, 4.4]] as [$x, $dur, $delay])
                        <span style="left: {{ $x }}%; animation-duration: {{ $dur }}s; animation-delay: {{ $delay }}s"></span>
                    @endforeach
                </div>
            </div>

            <div class="relative z-[3] max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center gap-6 md:gap-10 text-center md:text-start">
                <div class="ai-orb" aria-hidden="true">
                    <div class="ai-orb-glow"></div>
                    <div class="ai-orb-ring is-slow"></div>
                    <div class="ai-orb-ring"></div>
                    <div class="ai-orb-core"><img src="{{ asset('images/logo.jpg') }}" alt=""></div>
                    <div class="ai-orbit"><span>🐝</span></div>
                </div>

                <div class="flex-1 min-w-0 space-y-3"
                     x-data="{
                        i: 0, shown: '',
                        phrases() { return this.lang === 'ar'
                            ? ['بيختارلك العسل المناسب', 'بيضيف لسلتك بكبسة', 'بيتابع طلبك خطوة بخطوة', 'بيسمعك بالصوت 🎙️']
                            : ['picks the right honey for you', 'adds to your cart in one tap', 'tracks your order step by step', 'listens to your voice 🎙️']; },
                        async run() {
                            const sleep = (ms) => new Promise(r => setTimeout(r, ms));
                            while (true) {
                                const p = this.phrases()[this.i % this.phrases().length];
                                for (let k = 1; k <= p.length; k++) { this.shown = p.slice(0, k); await sleep(55); }
                                await sleep(1700);
                                for (let k = p.length; k >= 0; k--) { this.shown = p.slice(0, k); await sleep(25); }
                                this.i++;
                                await sleep(250);
                            }
                        }
                     }" x-init="window.matchMedia('(prefers-reduced-motion: reduce)').matches ? (shown = phrases()[0]) : run()">
                    <span class="ai-kicker">
                        <span x-text="lang === 'ar' ? '✨ خبرة النحّالين منذ 1994… صارت ذكاءً بين إيديك' : '✨ Beekeeping wisdom since 1994… now an AI in your hands'">✨ خبرة النحّالين منذ 1994… صارت ذكاءً بين إيديك</span>
                    </span>
                    <h1 class="font-display text-3xl sm:text-5xl font-bold honey-text leading-tight"
                        x-text="lang === 'ar' ? 'مساعد إسراء الذكي' : 'Esraa AI Assistant'">مساعد إسراء الذكي</h1>
                    <p class="text-honey-100/90 text-sm sm:text-lg font-semibold min-h-[1.75em]">
                        <span x-text="lang === 'ar' ? 'خبير عسل بيعرف كل جرّة بالخلية — ' : 'A honey expert who knows every jar in the hive — '"></span><span class="ai-typed" x-text="shown"></span><span class="ai-caret" aria-hidden="true"></span>
                    </p>
                    <div class="flex flex-wrap gap-2 justify-center md:justify-start pt-1">
                        @foreach ([['💡', 'بينصحك', 'Advises'], ['🛒', 'بيضيف للسلة', 'Adds to cart'], ['📦', 'بيتابع طلبك', 'Tracks orders'], ['🔥', 'بيعرف العروض', 'Knows offers'], ['🎙️', 'بيسمعك', 'Hears you']] as [$icon, $ar, $en])
                            <span class="ai-pill"><span>{{ $icon }}</span><span x-text="lang === 'ar' ? @js($ar) : @js($en)">{{ $locale === 'en' ? $en : $ar }}</span></span>
                        @endforeach
                    </div>
                </div>

                <div class="hidden xl:grid grid-cols-1 gap-3 w-44 shrink-0">
                    @foreach ([['⚡', 'ثواني', 'Seconds', 'ليرد عليك', 'to reply'], ['🌍', 'عربي · EN', 'AR · EN', 'بلغتك', 'your language'], ['🔒', '100%', '100%', 'أسعار المتجر الحقيقية', 'real store prices']] as [$icon, $ar, $en, $subAr, $subEn])
                        <div class="ai-stat">
                            <b>{{ $icon }} <span x-text="lang === 'ar' ? @js($ar) : @js($en)">{{ $locale === 'en' ? $en : $ar }}</span></b>
                            <span x-text="lang === 'ar' ? @js($subAr) : @js($subEn)">{{ $locale === 'en' ? $subEn : $subAr }}</span>
                        </div>
                    @endforeach
                </div>
            </div>
        </section>

        {{-- ===== اقتراحات | المحادثة | سلتك ===== --}}
        <div class="ai-layout max-w-[1440px] mx-auto px-3 sm:px-5" id="ai-chat" data-no-reveal>{{-- بلا حركة ظهور: المحادثة تصل بحركتها الخاصة --}}

            <aside class="ai-side ai-left" aria-label="Suggestions">
                @foreach ($promptGroups as $group)
                    <div class="ai-card">
                        <h3><span>{{ $group['icon'] }}</span><span x-text="lang === 'ar' ? @js($group['ar']) : @js($group['en'])">{{ $locale === 'en' ? $group['en'] : $group['ar'] }}</span></h3>
                        <div class="space-y-0.5">
                            @foreach ($group['items'] as [$ar, $en])
                                <button type="button" class="ai-prompt" @click="window.honeyChat && honeyChat.ask(lang === 'ar' ? @js($ar) : @js($en))"
                                        x-text="lang === 'ar' ? @js($ar) : @js($en)">{{ $locale === 'en' ? $en : $ar }}</button>
                            @endforeach
                        </div>
                    </div>
                @endforeach
            </aside>

            <section class="min-w-0 flex flex-col gap-2">
                <div class="ai-strip" aria-label="Suggestions">
                    @foreach ($stripPrompts as [$ar, $en])
                        <button type="button" @click="window.honeyChat && honeyChat.ask(lang === 'ar' ? @js($ar) : @js($en))"
                                x-text="lang === 'ar' ? @js($ar) : @js($en)">{{ $locale === 'en' ? $en : $ar }}</button>
                    @endforeach
                </div>
                <div class="ai-stage">
                    @include('partials.chatbot-widget', ['chatMode' => 'page'])
                </div>
            </section>

            <aside class="ai-side ai-right" aria-label="Cart and orders">
                {{-- سلتك مباشرة: تتحدث لحظة الإضافة من المحادثة --}}
                <div class="ai-card" x-data>
                    <h3>
                        <span>🛒</span><span x-text="lang === 'ar' ? 'سلتك' : 'Your cart'">سلتك</span>
                        <span x-show="$store.cart.count > 0" x-cloak x-text="$store.cart.count"
                              class="ms-auto bg-red-600 text-white text-[11px] min-w-6 h-6 px-1.5 rounded-full grid place-items-center font-sans"></span>
                    </h3>
                    <template x-if="$store.cart.items.length === 0">
                        <div class="text-center py-3 space-y-1">
                            <div class="text-4xl float-slow">🍯</div>
                            <p class="text-sm font-bold text-honey-900" x-text="lang === 'ar' ? 'سلتك فاضية' : 'Your cart is empty'"></p>
                            <p class="ai-note" x-text="lang === 'ar' ? 'قول للمساعد شو بدك، وهو بيختارلك ويضيف بكبسة.' : 'Tell the assistant what you need — it picks and adds in one tap.'"></p>
                        </div>
                    </template>
                    <div x-show="$store.cart.items.length > 0" x-cloak>
                        <template x-for="item in $store.cart.items" :key="item.variantId">
                            <div class="ai-cart-item">
                                <img :src="item.image || '{{ asset('images/logo.jpg') }}'" alt="">
                                <div class="min-w-0 flex-1">
                                    <p class="text-[13px] font-bold text-honey-900 truncate" x-text="lang === 'ar' ? item.nameAr : (item.nameEn || item.nameAr)"></p>
                                    <p class="text-[11.5px] text-gray-500" x-text="(lang === 'ar' ? item.variantAr : (item.variantEn || item.variantAr)) + ' · ' + item.qty + ' × ' + formatPrice(item.price)"></p>
                                </div>
                                <b class="text-[12.5px] text-honey-800" x-text="formatPrice(item.price * item.qty)"></b>
                            </div>
                        </template>
                        <div class="flex justify-between items-center mt-2 pt-2 border-t border-honey-200">
                            <span class="text-sm font-bold text-honey-900" x-text="lang === 'ar' ? 'المجموع' : 'Total'"></span>
                            <span class="font-display text-lg font-bold honey-text-dark" x-text="formatPrice($store.cart.total) + (lang === 'ar' ? ' ل.ج' : ' SYP')"></span>
                        </div>
                        <p x-show="$store.cart.savings > 0" class="text-[12px] font-bold text-emerald-700 mt-1"
                           x-text="(lang === 'ar' ? '🎉 وفّرت ' : '🎉 You save ') + formatPrice($store.cart.savings)"></p>
                        <div class="grid grid-cols-2 gap-2 mt-3">
                            <button type="button" class="ai-btn ai-btn-ghost" @click="$store.cart.open()" x-text="lang === 'ar' ? 'افتح السلة' : 'Open cart'"></button>
                            <button type="button" class="ai-btn ai-btn-gold" @click="$store.cart.open(); $store.cart.startCheckout()" x-text="lang === 'ar' ? 'أكمل الطلب' : 'Checkout'"></button>
                        </div>
                    </div>
                </div>

                {{-- آخر طلب --}}
                <div class="ai-card">
                    <h3><span>📦</span><span x-text="lang === 'ar' ? 'آخر طلب' : 'Latest order'">آخر طلب</span></h3>
                    @auth
                        @if ($latestOrder)
                            @php $st = $statuses[$latestOrder['status']] ?? ['ar' => $latestOrder['status'], 'en' => $latestOrder['status']]; @endphp
                            <div class="flex items-center justify-between gap-2">
                                <b class="text-honey-900">#{{ $latestOrder['id'] }}</b>
                                <span class="status-pill {{ $latestOrder['status'] === 'cancelled' ? 'bg-red-100 text-red-800' : ($latestOrder['status'] === 'delivered' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900') }}">
                                    <x-t :ar="$st['ar']" :en="$st['en']" />
                                </span>
                            </div>
                            @if ($latestOrder['status'] !== 'cancelled')
                                <div class="ai-progress mt-3"><i style="width: {{ max(8, $orderStep * 25) }}%"></i></div>
                                <p class="ai-note mt-1"><x-t :ar="'المرحلة ' . $orderStep . ' من 4'" :en="'Step ' . $orderStep . ' of 4'" /></p>
                            @endif
                            <div class="grid grid-cols-2 gap-2 mt-3">
                                <button type="button" class="ai-btn ai-btn-gold" @click="window.honeyChat && honeyChat.ask(lang === 'ar' ? 'وين طلبي؟' : 'Where is my order?')"
                                        x-text="lang === 'ar' ? 'تابع بالمساعد' : 'Ask assistant'"></button>
                                <a class="ai-btn ai-btn-ghost" href="{{ route('account.orders') }}#order-{{ $latestOrder['id'] }}"><x-t ar="التفاصيل" en="Details" /></a>
                            </div>
                        @else
                            <p class="ai-note"><x-t ar="ما عندك طلبات لسا. خلّي المساعد يقترحلك أول طلب 🍯" en="No orders yet. Let the assistant suggest your first one 🍯" /></p>
                        @endif
                    @else
                        <p class="ai-note mb-3"><x-t ar="سجّل دخول لتتابع طلباتك وتشوف أسعارك الخاصة." en="Log in to track your orders and see your own prices." /></p>
                        <a class="ai-btn ai-btn-gold w-full" href="{{ route('auth.access', ['return' => '/assistant']) }}"><x-t ar="🔑 سجّل دخول" en="🔑 Log in" /></a>
                    @endauth
                </div>

                <div class="ai-card">
                    <p class="ai-note">
                        <x-t ar="🔒 الأسعار والمخزون من المتجر مباشرة، والمساعد ما بيضيف ولا بيلغي شي إلا بكبستك." en="🔒 Prices and stock come straight from the store, and the assistant never adds or cancels anything without your tap." />
                    </p>
                    <p class="ai-note mt-2">
                        <x-t ar="⚕️ نصائح العسل للمعلومة العامة ومو بديل عن استشارة الطبيب." en="⚕️ Honey tips are general information, not a substitute for medical advice." />
                    </p>
                </div>
            </aside>
        </div>
    </main>

    @include('partials.bottom-nav')
    @include('partials.cart-drawer')

    <script>
        // جاي من النافذة أو عنده محادثة: نُظهر لوحة المحادثة مباشرة (قبل أول رسم، حتى تتطابق حركة الانتقال)
        (function () {
            let fromWindow = false, hasChat = false;
            try { fromWindow = !!sessionStorage.getItem('hc-vt'); hasChat = (JSON.parse(localStorage.getItem('esraa_royal_honey_chat_v1') || '{}').messages || []).length > 0; } catch (e) {}
            if (fromWindow || hasChat) {
                const stage = document.getElementById('ai-chat');
                window.scrollTo({ top: Math.max(0, stage.getBoundingClientRect().top + window.scrollY - 84), behavior: 'instant' });
            }
        })();
    </script>
</body>
</html>
