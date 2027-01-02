<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}" x-data="{ lang: '{{ app()->getLocale() }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'العروض | عسل إسراء الملكي' : 'Offers | Esraa Royal Honey'">العروض | عسل إسراء الملكي</title>
    @include('partials.head-assets')
    @include('partials.site-css')
</head>
<body class="text-gray-800 min-h-screen">

    @include('partials.site-header', ['subtitleAr' => 'عروض لفترة محدودة', 'subtitleEn' => 'Limited-time offers'])

    {{-- المنتجات اللي عليها عرض فعلاً لهذا الزبون (StoreController@offers)، والأعلى خصماً أولاً --}}
    <main x-data="catalogPage(@js($offers))" class="max-w-7xl mx-auto px-4 py-8 sm:py-10 space-y-10 pb-40 md:pb-28">

        @php
            // أيقونة الموسم من عنوانه
            $seasonTitle = $season->first()['offer']['titleAr'] ?? '';
            $seasonIcon = match (true) {
                (bool) preg_match('/آخر السنة|رأس السنة|شتا/u', $seasonTitle) => '❄️',
                str_contains($seasonTitle, 'رمضان')                         => '🌙',
                (bool) preg_match('/الأم|المعلم/u', $seasonTitle)            => '💐',
                (bool) preg_match('/قطاف|ربيع/u', $seasonTitle)              => '🌼',
                (bool) preg_match('/عيد|أضحى|فطر/u', $seasonTitle)           => '🎉',
                default                                                     => '✨',
            };
            $jumps = array_filter([
                $secret ? ['royal', '👑', 'العرض الملكي', 'The Royal Offer'] : null,
                $season->isNotEmpty() ? ['season', $seasonIcon, $seasonTitle ?: 'عرض مميّز', $season->first()['offer']['titleEn'] ?: 'Featured offer'] : null,
                $ending->isNotEmpty() ? ['last-chance', '⏳', 'آخر فرصة', 'Last chance'] : null,
                $ongoing->isNotEmpty() ? ['ongoing', '🍯', 'عروض مستمرة', 'Ongoing offers'] : null,
            ]);
        @endphp
        <div class="of-top" data-no-reveal @if (count($jumps) > 1) x-data="offerJumps()" @endif>
        <x-t as="h1" class="sr-only" ar="العروض" en="Offers" />
        @if (count($jumps) > 1)
            <nav class="of-jumps" data-offer-jumps data-no-reveal :aria-label="lang === 'ar' ? 'أقسام العروض' : 'Offer sections'">
                @foreach ($jumps as [$id, $icon, $ar, $en])
                    <a href="#{{ $id }}" :class="active === '{{ $id }}' ? 'is-on' : ''" :aria-current="active === '{{ $id }}' ? 'true' : null"><span aria-hidden="true">{{ $icon }}</span><x-t :ar="$ar" :en="$en" /></a>
                @endforeach
            </nav>
        @endif
        </div>

        @include('partials.secret-offer')

        @if ($offers->isEmpty() && ! $secret)
            <section class="honey-banner drip rounded-[2rem] shadow-2xl px-5 py-14 text-center text-white" data-no-reveal data-offers-empty>
                <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
                <div class="relative z-[2] space-y-4">
                    <span class="inline-block text-5xl float-slow">🍯</span>
                    @if ($hasTradePrices)
                        <x-t as="h2" class="font-display text-3xl sm:text-4xl font-bold honey-text" ar="سعرك التجاري هو الأفضل" en="Your trade price is the best" />
                        <x-t as="p" class="text-honey-100/90 max-w-xl mx-auto" ar="أسعارك التجارية مفعّلة على كل المنتجات، وإذا نزل عرض أوفر منها بتاخده تلقائياً." en="Your trade prices are active on every product. If an offer beats them, you get it automatically." />
                    @else
                        <x-t as="h2" class="font-display text-3xl sm:text-4xl font-bold honey-text" ar="العروض عم تتحضّر" en="New offers are brewing" />
                        <x-t as="p" class="text-honey-100/90 max-w-xl mx-auto" ar="ما في عروض هلق، بس النحل عم يشتغل. لبين ما تنزل، شوف تشكيلتنا كاملة." en="No offers right now, but the bees are busy. Meanwhile, explore our full collection." />
                    @endif
                    <div class="flex flex-wrap justify-center gap-3 pt-2">
                        <a href="{{ url('/honey-types') }}" class="btn-honey"><span>🍯</span><x-t ar="أنواع العسل" en="Honey types" /></a>
                        <a href="{{ url('/bee-products') }}" class="btn-glass"><span>🐝</span><x-t ar="منتجات الخلية" en="Hive products" /></a>
                    </div>
                </div>
            </section>
        @endif

        @if ($season->isNotEmpty())
            @include('partials.offer-season')
        @endif

        @foreach ([
            ['last-chance', $ending, 'آخر فرصة', 'Last chance', 'بتخلص خلال يومين، وبعدها بيرجع السعر العادي.', 'They end within two days, then the regular price is back.', '⏳'],
            ['ongoing', $ongoing, 'عروض مستمرة', 'Ongoing offers', 'خصومات حلوة على منتجات مختارة.', 'Great discounts on selected products.', '🍯'],
        ] as [$id, $list, $ar, $en, $noteAr, $noteEn, $icon])
            @if ($list->isNotEmpty())
                <section id="{{ $id }}" class="of-section is-{{ $id }}" data-no-reveal data-offer-section="{{ $id }}">
                    <header class="of-head">
                        <span class="of-head-icon" aria-hidden="true">{{ $icon }}</span>
                        <x-t as="h2" class="font-display" :ar="$ar" :en="$en" />
                        <x-t as="p" :ar="$noteAr" :en="$noteEn" />
                    </header>
                    <div class="of-grid">
                        @foreach ($list as $product)
                            @include('partials.offer-card', ['product' => $product])
                        @endforeach
                    </div>
                </section>
            @endif
        @endforeach
    </main>

    <style>
        .of-seal { position: absolute; z-index: 3; top: -20px; inset-inline-start: -14px; width: 136px; cursor: pointer; animation: ofSeal 5s ease-in-out infinite; }
        .of-seal svg { width: 100%; height: auto; overflow: visible; display: block; filter: drop-shadow(0 12px 16px rgba(60, 20, 0, .55)); }
        .of-seal-text { position: absolute; inset: 5% 0 auto; height: 65%; display: grid; place-content: center; text-align: center; color: #fff; text-shadow: 0 2px 5px rgba(110, 40, 0, .85); }
        .of-seal-text b { font-size: 38px; font-weight: 900; line-height: 1; }
        .of-seal-text i { font-style: normal; font-size: 14px; font-weight: 900; }
        .of-drip { transform-box: fill-box; transform-origin: top; animation: ofDrip 3.4s ease-in-out infinite; }
        .of-shine { animation: ofShine 3.8s ease-in-out infinite; }
        .of-orbit { position: absolute; left: 50%; top: 37%; width: 0; height: 0; animation: ofOrbit 6s linear infinite; pointer-events: none; }
        .of-orbit em { position: absolute; left: 74px; top: -14px; font-style: normal; font-size: 23px; }
        .of-seal.is-pop { animation: ofPop .6s cubic-bezier(.22, 1, .36, 1); }
        .of-drop { position: fixed; z-index: 9999; width: 11px; height: 14px; border-radius: 60% 60% 55% 55% / 75% 75% 45% 45%; background: radial-gradient(circle at 35% 30%, #ffe9a8, #f2a516 60%, #b9500a); pointer-events: none; }
        @keyframes ofSeal { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(4deg); } }
        @keyframes ofDrip { 0%, 100% { transform: scaleY(.62); } 55% { transform: scaleY(1.08); } }
        @keyframes ofShine { 0%, 45% { translate: 0 0; } 80%, 100% { translate: 210px 0; } }
        @keyframes ofOrbit { to { transform: rotate(-360deg); } }
        @keyframes ofPop { 30% { transform: scale(.86) rotate(-10deg); } 65% { transform: scale(1.14) rotate(8deg); } }
        .of-card { transition: transform .3s cubic-bezier(.22, 1, .36, 1), box-shadow .3s; }
        .of-card .offer-ribbon { animation: ofWiggle 4s ease-in-out infinite; }
        @keyframes ofWiggle { 0%, 82%, 100% { transform: rotate(0); } 86% { transform: rotate(-5deg) scale(1.05); } 90% { transform: rotate(5deg) scale(1.05); } 94% { transform: rotate(-3deg); } }
        .of-grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.25rem; }
        .of-grid > * { flex: 1 1 262px; max-width: 390px; }
        /* أزرار الأقسام: عائمة تحت الهيدر طول الصفحة، والقسم الحالي مضوّي */
        .of-top { margin-bottom: -2.5rem; }
        .of-top:has(.of-jumps) { position: sticky; top: calc(var(--head-h, 74px) + 8px); z-index: 40; display: flex; justify-content: center; margin-bottom: -1.25rem; pointer-events: none; }
        .of-jumps { pointer-events: auto; display: flex; gap: .4rem; max-width: 100%; overflow-x: auto; scrollbar-width: none; padding: .4rem; border-radius: 999px; background: rgba(255, 252, 243, .82); border: 1px solid #f0d28c;
            -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); box-shadow: 0 14px 30px -18px rgba(120, 60, 0, .65); }
        .of-jumps a { flex-shrink: 0; display: inline-flex; align-items: center; gap: .45rem; padding: .5rem 1.05rem; border-radius: 999px; font-size: 14px; font-weight: 800; color: #7c3a0a; transition: background .25s, color .25s, box-shadow .25s; }
        .of-jumps a:hover { background: #ffeec2; }
        .of-jumps a.is-on { color: #ffe2a3; background: linear-gradient(135deg, #7a3b0a, #2f1505); box-shadow: 0 8px 18px -10px rgba(60, 25, 0, .9), inset 0 0 0 1px rgba(255, 207, 102, .5); }
        @media (max-width: 639px) { .of-jumps a { padding: .45rem .85rem; font-size: 13px; } }
        .of-section { display: grid; gap: 1.5rem; scroll-margin-top: var(--of-stop, 150px); }
        .of-name:hover h3 { color: #b45309; }
        .of-head { display: grid; justify-items: center; gap: .3rem; text-align: center; }
        .of-head-icon { display: grid; place-items: center; width: 58px; height: 65px; font-size: 25px; background: linear-gradient(180deg, #ffe39a, #f5b02a); clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
        .of-head h2 { font-size: clamp(1.7rem, 3.4vw, 2.3rem); font-weight: 700; line-height: 1.4; color: #8a3f06; }
        .of-head p { font-weight: 700; color: #92560f; }
        .is-last-chance .of-head-icon { background: linear-gradient(180deg, #ffc2a3, #e4572e); animation: ofHurry 1.6s ease-in-out infinite; }
        .is-last-chance .of-head h2 { color: #a8330f; }
        .is-last-chance .of-card { border-color: #f3a98d; box-shadow: 0 20px 40px -26px rgba(200, 60, 20, .7); }
        @keyframes ofHurry { 0%, 60%, 100% { transform: rotate(0); } 70% { transform: rotate(-9deg); } 80% { transform: rotate(9deg); } 90% { transform: rotate(-5deg); } }
        .of-card { display: flex; flex-direction: column; overflow: hidden; padding: .75rem; }
        .of-img { position: relative; display: block; border-radius: 1rem; overflow: hidden; }
        .of-img img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; }
        .of-body { display: grid; gap: .6rem; padding: .85rem .25rem .25rem; align-content: start; }
        .of-sizes { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
        .of-sizes li { display: flex; align-items: center; justify-content: space-between; gap: .6rem; padding: .5rem .65rem; border-radius: 12px; background: #fffaf0; border: 1px solid #f5e3b5; }
        .of-add { flex-shrink: 0; padding: .45rem .9rem; border-radius: 999px; font-size: 12.5px; font-weight: 900; color: #3a1a06; background: linear-gradient(135deg, #ffd361, #f2a516); cursor: pointer; transition: transform .2s, filter .2s; }
        .of-add:hover { transform: translateY(-1px); filter: brightness(1.05); }
        .of-add:active { transform: scale(.95); }
        @media (prefers-reduced-motion: reduce) { .of-seal, .of-seal.is-pop, .of-drip, .of-shine, .of-orbit, .of-head-icon, .of-card .offer-ribbon { animation: none !important; } }
    </style>

    <script>
        // رشّة عسل من الزر عند الإضافة للسلة أو الكبس على الختم
        window.honeyBurst = (el, count = 14) => {
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const r = el.getBoundingClientRect();
            for (let i = 0; i < count; i++) {
                const drop = document.createElement('span');
                drop.className = 'of-drop';
                drop.style.left = (r.left + r.width / 2) + 'px';
                drop.style.top = (r.top + r.height / 2) + 'px';
                document.body.appendChild(drop);
                const angle = Math.PI * 2 * i / count + Math.random() * .4;
                const dist = 55 + Math.random() * 60;
                const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist;
                drop.animate([
                    { transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 },
                    { transform: `translate(${x}px, ${y - 25}px) scale(1.1)`, opacity: 1, offset: .5, easing: 'ease-in' },
                    { transform: `translate(${x * 1.15}px, ${y + 80}px) scale(.6)`, opacity: 0 },
                ], { duration: 850 + Math.random() * 250, easing: 'ease-out' }).onfinish = () => drop.remove();
            }
        };
        window.offerJumps = () => ({
            active: '',
            init() {
                const root = document.documentElement;
                const head = document.querySelector('.site-header');
                const ids = [...this.$el.querySelectorAll('a')].map((a) => a.hash.slice(1));
                let queued = false;
                const measure = () => {
                    root.style.setProperty('--head-h', head.offsetHeight + 'px');
                    root.style.setProperty('--of-stop', head.offsetHeight + this.$el.offsetHeight + 22 + 'px');
                    update();
                };
                const update = () => {
                    queued = false;
                    // القسم الحالي = آخر قسم وصل راسه لتلت الشاشة، وبآخر الصفحة القسم الأخير
                    const end = window.innerHeight + scrollY >= root.scrollHeight - 4;
                    const now = end ? ids.at(-1) : ids.filter((id) => document.getElementById(id).getBoundingClientRect().top < innerHeight * .36).at(-1) || ids[0];
                    if (now === this.active) return;
                    this.active = now;
                    const nav = this.$el.querySelector('nav'), link = nav.querySelector(`a[href="#${now}"]`);
                    const n = nav.getBoundingClientRect(), l = link.getBoundingClientRect();
                    nav.scrollBy({ left: l.left + l.width / 2 - n.left - n.width / 2, behavior: 'smooth' });
                };
                addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
                addEventListener('resize', measure);
                addEventListener('load', measure);
                measure();
            },
        });
        window.offerSeal = (percent) => ({
            n: percent,
            init() {
                if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                const start = performance.now();
                const step = (now) => {
                    const t = Math.min(1, (now - start) / 1300);
                    this.n = Math.round(percent * (1 - Math.pow(1 - t, 3)));
                    if (t < 1) requestAnimationFrame(step);
                };
                requestAnimationFrame(step);
            },
            pop(el) { honeyBurst(el, 18); el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop'); },
        });
    </script>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
