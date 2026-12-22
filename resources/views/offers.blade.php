<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}" x-data="{ lang: '{{ app()->getLocale() }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'العروض | عسل إسراء الملكي' : 'Offers | Esraa Royal Honey'">العروض | عسل إسراء الملكي</title>
    @include('partials.head-assets')
</head>
<body class="text-gray-800 min-h-screen">

    @include('partials.site-header', ['subtitleAr' => 'عروض لفترة محدودة', 'subtitleEn' => 'Limited-time offers'])

    {{-- المنتجات اللي عليها عرض فعلاً لهذا الزبون (StoreController@offers)، والأعلى خصماً أولاً --}}
    <main x-data="catalogPage(@js($offers))" class="max-w-7xl mx-auto px-4 py-8 sm:py-10 space-y-10 pb-40 md:pb-28">

        @if ($offers->isEmpty())
            <section class="honey-banner drip rounded-[2rem] shadow-2xl px-5 py-14 text-center text-white" data-no-reveal data-offers-empty>
                <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
                <div class="relative z-[2] space-y-4">
                    <span class="inline-block text-5xl float-slow">🍯</span>
                    @if ($hasTradePrices)
                        <x-t as="h1" class="font-display text-3xl sm:text-4xl font-bold honey-text" ar="سعرك التجاري هو الأفضل" en="Your trade price is the best" />
                        <x-t as="p" class="text-honey-100/90 max-w-xl mx-auto" ar="أسعارك التجارية مفعّلة على كل المنتجات، وإذا نزل عرض أوفر منها بتاخده تلقائياً." en="Your trade prices are active on every product. If an offer beats them, you get it automatically." />
                    @else
                        <x-t as="h1" class="font-display text-3xl sm:text-4xl font-bold honey-text" ar="العروض عم تتحضّر" en="New offers are brewing" />
                        <x-t as="p" class="text-honey-100/90 max-w-xl mx-auto" ar="ما في عروض هلق، بس النحل عم يشتغل. لبين ما تنزل، شوف تشكيلتنا كاملة." en="No offers right now, but the bees are busy. Meanwhile, explore our full collection." />
                    @endif
                    <div class="flex flex-wrap justify-center gap-3 pt-2">
                        <a href="{{ url('/honey-types') }}" class="btn-honey"><span>🍯</span><x-t ar="أنواع العسل" en="Honey types" /></a>
                        <a href="{{ url('/bee-products') }}" class="btn-glass"><span>🐝</span><x-t ar="منتجات الخلية" en="Hive products" /></a>
                    </div>
                </div>
            </section>

            @include('partials.secret-offer')
        @else
            @php $hero = $offers->first(); $best = $hero['offerVariants'][0]; @endphp

            {{-- العرض المميز --}}
            <section class="honey-banner drip rounded-[2rem] shadow-2xl text-white mb-14" data-no-reveal data-offer-hero="{{ $hero['slug'] }}">
                <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
                <div class="relative z-[2] grid md:grid-cols-[1fr_1.15fr] gap-7 md:gap-10 items-center p-5 sm:p-8 md:p-10">
                    <div class="relative">
                        <a href="{{ $hero['pageUrl'] }}" class="of-hero-img zoom-img">
                            @if ($hero['image'])
                                <img src="{{ $hero['image'] }}" alt="{{ $hero['nameAr'] }}">
                            @endif
                        </a>
                        {{-- ختم الشمع: خلية عسل عم تنقّط، الرقم بيعدّ لفوق، ونحلة بتدور حواليه. بالكبس بيرشّ عسل --}}
                        <button type="button" class="of-seal" data-offer-seal x-data="offerSeal({{ (int) $hero['offer']['maxPercent'] }})" @click="pop($el)"
                                aria-label="{{ $hero['offer']['maxPercent'] }}%">
                            <svg viewBox="0 0 120 160" aria-hidden="true">
                                <defs>
                                    <linearGradient id="ofWax" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffdc74" /><stop offset=".5" stop-color="#f29a0c" /><stop offset="1" stop-color="#b9500a" /></linearGradient>
                                    <clipPath id="ofHex"><path d="M60 8 106 34v52L60 112 14 86V34z" /></clipPath>
                                </defs>
                                <g fill="#cf6c08">
                                    <rect class="of-drip" x="30" y="86" width="11" height="42" rx="5.5" />
                                    <rect class="of-drip" x="54" y="98" width="13" height="52" rx="6.5" style="animation-delay: -1.1s" />
                                    <rect class="of-drip" x="81" y="86" width="10" height="36" rx="5" style="animation-delay: -2s" />
                                </g>
                                <path d="M60 8 106 34v52L60 112 14 86V34z" fill="url(#ofWax)" stroke="#b9500a" stroke-width="9" stroke-linejoin="round" />
                                <path d="M60 19 96 39.500v41L60 101 24 80.500v-41z" fill="none" stroke="#fff3cf" stroke-width="2" stroke-dasharray="5 5" opacity=".85" />
                                <g clip-path="url(#ofHex)"><rect class="of-shine" x="-50" y="-20" width="26" height="170" fill="#fff" opacity=".45" transform="rotate(20)" /></g>
                            </svg>
                            <span class="of-seal-text"><b dir="ltr"><span x-text="n">{{ $hero['offer']['maxPercent'] }}</span>%</b><x-t as="i" ar="خصم" en="OFF" /></span>
                            <span class="of-orbit" aria-hidden="true"><em>🐝</em></span>
                        </button>
                    </div>
                    <div class="space-y-4 text-center md:text-start">
                        <x-t as="span" class="of-pill" :ar="'🔥 ' . ($hero['offer']['titleAr'] ?: 'العرض الأقوى')" :en="'🔥 ' . ($hero['offer']['titleEn'] ?: 'Top offer')" />
                        <x-t as="h1" class="block font-display text-3xl sm:text-5xl font-bold honey-text leading-tight" :ar="$hero['nameAr']" :en="$hero['nameEn']" />
                        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 justify-center md:justify-start">
                            <span class="text-3xl sm:text-4xl font-black text-white">{{ number_format($best['price']) }}</span>
                            <x-t class="font-bold text-honey-100" ar="ل.ج" en="SYP" />
                            <s class="text-honey-200/70 text-lg">{{ number_format($best['basePrice']) }}</s>
                            <x-t class="text-sm font-bold text-honey-100/90" :ar="'(' . trim(str_replace(['(', ')'], ' ', $best['labelAr'])) . ')'" :en="'(' . $best['labelEn'] . ')'" />
                        </div>
                        <x-t as="p" class="block text-honey-100/90 font-semibold" ar="النحل فتحلك الخلية لوقت محدود. خود حصتك قبل ما تنقّط آخر نقطة 🍯" en="The bees opened the hive for a limited time. Grab your share before the last drop falls 🍯" />
                        <x-t as="p" class="inline-block of-save" :ar="'بتوفّر ' . number_format($best['basePrice'] - $best['price']) . ' ل.ج'" :en="'You save ' . number_format($best['basePrice'] - $best['price']) . ' SYP'" />
                        <div>
                            @include('partials.offer-countdown', ['endsAt' => $hero['endsAt'], 'startsAt' => $hero['startsAt'], 'size' => 'lg'])
                        </div>
                        <div class="flex flex-wrap gap-3 justify-center md:justify-start pt-1">
                            <button type="button" class="btn-honey" data-offer-add="{{ $best['id'] }}" @click="honeyBurst($el); qty = { [{{ $best['id'] }}]: 1 }; setTimeout(() => addSelectedToCart(), 420)">
                                <span>🛒</span><x-t ar="أضفه للسلة" en="Add to cart" />
                            </button>
                            <a href="{{ $hero['pageUrl'] }}" class="btn-glass"><x-t ar="تفاصيل المنتج" en="Product details" /></a>
                        </div>
                    </div>
                </div>
            </section>

            @include('partials.secret-offer')

            {{-- كل العروض: العرض المميز أيضاً إذا كان له أكثر من حجم --}}
            @php $cards = $offers->filter(fn ($p, $i) => $i > 0 || count($p['offerVariants']) > 1)->values(); @endphp
            @if ($cards->isNotEmpty())
                <section class="space-y-6">
                    <x-t as="h2" class="block font-display text-3xl font-bold text-center honey-text-dark" ar="كل العروض" en="All offers" />
                    <div class="of-grid">
                        @foreach ($cards as $product)
                            <article class="card-honey of-card" data-offer-card="{{ $product['slug'] }}">
                                <a href="{{ $product['pageUrl'] }}" class="of-img zoom-img">
                                    @if ($product['image'])
                                        <img src="{{ $product['image'] }}" alt="{{ $product['nameAr'] }}" loading="lazy">
                                    @endif
                                    @include('partials.offer-badge', ['offer' => $product['offer'], 'style' => 'ribbon'])
                                </a>
                                <div class="of-body">
                                    <x-t as="h3" class="font-display text-lg font-bold text-honey-900" :ar="$product['nameAr']" :en="$product['nameEn']" />
                                    @if ($product['offer']['titleAr'])
                                        <x-t as="p" class="text-xs font-bold text-honey-700" :ar="'🎁 ' . $product['offer']['titleAr']" :en="'🎁 ' . $product['offer']['titleEn']" />
                                    @endif
                                    <div class="text-honey-700">@include('partials.offer-countdown', ['endsAt' => $product['endsAt'], 'size' => 'sm'])</div>
                                    <ul class="of-sizes">
                                        @foreach ($product['offerVariants'] as $variant)
                                            <li>
                                                <div class="min-w-0">
                                                    <x-t as="span" class="block text-xs font-bold text-honey-900" :ar="$variant['labelAr']" :en="$variant['labelEn']" />
                                                    <span class="flex flex-wrap items-baseline gap-x-1.5">
                                                        <b class="text-honey-800">{{ number_format($variant['price']) }}</b>
                                                        <s class="text-[11px] text-gray-400">{{ number_format($variant['basePrice']) }}</s>
                                                        <x-t class="text-[11px] font-bold text-green-700" :ar="'وفّر ' . number_format($variant['basePrice'] - $variant['price'])" :en="'Save ' . number_format($variant['basePrice'] - $variant['price'])" />
                                                    </span>
                                                </div>
                                                <button type="button" class="of-add" data-offer-add="{{ $variant['id'] }}" @click="honeyBurst($el); qty = { [{{ $variant['id'] }}]: 1 }; setTimeout(() => addSelectedToCart(), 420)">
                                                    <x-t ar="+ أضف" en="+ Add" />
                                                </button>
                                            </li>
                                        @endforeach
                                    </ul>
                                </div>
                            </article>
                        @endforeach
                    </div>
                </section>
            @endif
        @endif
    </main>

    <style>
        .of-hero-img { position: relative; display: block; border-radius: 1.6rem; overflow: hidden; border: 3px solid rgba(255, 214, 120, .35); box-shadow: 0 24px 50px -24px rgba(0, 0, 0, .7); }
        .of-hero-img img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; }
        .of-seal { position: absolute; z-index: 3; top: -20px; inset-inline-start: -14px; width: 136px; cursor: pointer; animation: ofSeal 5s ease-in-out infinite; }
        .of-seal svg { width: 100%; height: auto; overflow: visible; display: block; filter: drop-shadow(0 12px 16px rgba(60, 20, 0, .55)); }
        .of-seal-text { position: absolute; inset: 5% 0 auto; height: 65%; display: grid; place-content: center; text-align: center; color: #fff; text-shadow: 0 2px 5px rgba(110, 40, 0, .85); }
        .of-seal-text b { font-size: 33px; font-weight: 900; line-height: 1; }
        .of-seal-text i { font-style: normal; font-size: 14px; font-weight: 900; }
        .of-drip { transform-box: fill-box; transform-origin: top; animation: ofDrip 3.4s ease-in-out infinite; }
        .of-shine { animation: ofShine 3.8s ease-in-out infinite; }
        .of-orbit { position: absolute; left: 50%; top: 37%; width: 0; height: 0; animation: ofOrbit 6s linear infinite; pointer-events: none; }
        .of-orbit em { position: absolute; left: 60px; top: -14px; font-style: normal; font-size: 23px; }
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
        .of-pill { display: inline-block; padding: .35rem .95rem; border-radius: 999px; font-size: 13px; font-weight: 800; color: #ffe2a3; background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 214, 120, .4); }
        .of-save { padding: .3rem .85rem; border-radius: 999px; font-size: 13px; font-weight: 900; color: #14532d; background: #bbf7d0; }
        .of-grid { display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); }
        .of-grid > * { max-width: 420px; width: 100%; margin-inline: auto; }
        .of-card { display: flex; flex-direction: column; overflow: hidden; padding: .75rem; }
        .of-img { position: relative; display: block; border-radius: 1rem; overflow: hidden; }
        .of-img img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; }
        .of-body { display: grid; gap: .6rem; padding: .85rem .25rem .25rem; align-content: start; }
        .of-sizes { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
        .of-sizes li { display: flex; align-items: center; justify-content: space-between; gap: .6rem; padding: .5rem .65rem; border-radius: 12px; background: #fffaf0; border: 1px solid #f5e3b5; }
        .of-add { flex-shrink: 0; padding: .45rem .9rem; border-radius: 999px; font-size: 12.5px; font-weight: 900; color: #3a1a06; background: linear-gradient(135deg, #ffd361, #f2a516); cursor: pointer; transition: transform .2s, filter .2s; }
        .of-add:hover { transform: translateY(-1px); filter: brightness(1.05); }
        .of-add:active { transform: scale(.95); }
        @media (max-width: 639px) { .of-seal { width: 104px; } .of-seal-text b { font-size: 27px; } .of-orbit em { left: 48px; } }
        @media (prefers-reduced-motion: reduce) { .of-seal, .of-seal.is-pop, .of-drip, .of-shine, .of-orbit, .of-card .offer-ribbon { animation: none; } }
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
