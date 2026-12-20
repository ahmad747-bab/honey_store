<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}" x-data="{ lang: '{{ app()->getLocale() }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'منتجات خلية النحل | عسل إسراء الملكي' : 'Beehive Products | Esraa Royal Honey'">منتجات خلية النحل | عسل إسراء الملكي</title>
    @include('partials.head-assets')
</head>
<body class="text-gray-800 min-h-screen">

    @include('partials.site-header', ['subtitleAr' => 'منتجات خلية النحل الطبيعية', 'subtitleEn' => 'Natural Beehive Products'])

    {{-- المنتجات والأسعار والمخزون من قاعدة البيانات (StoreController@beeProducts) --}}
    <main x-data="catalogPage(@js($products))" class="max-w-7xl mx-auto px-4 py-8 sm:py-10 space-y-10 pb-40 md:pb-28">

        <section class="honey-banner drip rounded-[2rem] shadow-2xl px-5 py-10 sm:py-14 text-center text-white mb-12" data-no-reveal>
            <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
            <div class="relative z-[2] space-y-3">
                <span class="inline-block text-4xl float-slow">🐝</span>
                <x-t as="h2" class="font-display text-3xl sm:text-4xl font-bold honey-text" ar="منتجات خلية النحل" en="Beehive Products" />
                <x-t as="p" class="text-honey-100/90 text-sm sm:text-base max-w-xl mx-auto"
                     ar="تعرّف على منتجاتنا واختر الكمية المناسبة لك." en="Explore our products and choose the quantities you need." />
            </div>
        </section>

        @if ($products->isEmpty())
            <div class="card-honey p-10 text-center space-y-2">
                <div class="text-5xl">🐝</div>
                <x-t as="p" class="font-bold text-honey-900" ar="لا توجد منتجات معروضة حالياً." en="No products are listed at the moment." />
            </div>
        @endif

        {{-- 4 بطاقات بالصف (3 بالتابلت، 2 بالموبايل)؛ "الفوائد والاستخدام" تفتح البطاقة مكانها لتأخذ الصف كاملاً (مثل أنواع العسل) --}}
        <section class="hive-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            @foreach ($products as $product)
                @php
                    $hasInfo = ! empty($product['specsAr']) || ! empty($product['benefitsAr']);
                    $specAr = collect($product['specsAr'] ?? [])->pluck('text', 'label');
                    $specEn = collect($product['specsEn'] ?? [])->pluck('text', 'label');
                    $teaserAr = collect($product['benefitsAr'] ?? [])->take(2)->pluck('label')->implode(' · ');
                    $teaserEn = collect($product['benefitsEn'] ?? [])->take(2)->pluck('label')->implode(' · ');
                @endphp
                <article x-data="{ open: false, toggle() { toggleHiveCard(this, $el); } }"
                         class="product-card hive-card card-honey group p-2.5 sm:p-3"
                         :class="open ? 'is-open' : ''"
                         style="view-transition-name: hive-card-{{ $loop->index }}">
                    <div class="hive-card-body">
                        <div class="hive-media relative overflow-hidden rounded-xl sm:rounded-2xl bg-honey-50 {{ $hasInfo ? 'cursor-pointer' : '' }}"
                             @if ($hasInfo) @click="toggle()" @endif>
                            @if ($product['image'])
                                <img src="{{ $product['image'] }}" alt="{{ $product['nameAr'] }}" loading="lazy" class="w-full object-cover">
                            @else
                                <div class="w-full grid place-items-center text-5xl hive-noimg">🐝</div>
                            @endif
                            <div class="absolute inset-0 bg-gradient-to-t from-honey-950/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-500"></div>
                            @include('partials.offer-badge', ['offer' => $product['offer'] ?? null, 'style' => 'ribbon'])
                        </div>

                        <div class="hive-main min-w-0 flex flex-col">
                            <x-t as="h3" class="hive-name text-center text-sm sm:text-base font-bold text-honey-900 px-1 pt-3 pb-1 min-h-[52px] flex items-center justify-center"
                                 :ar="$product['nameAr']" :en="$product['nameEn']" />

                            {{-- لمحة عن الفوائد على البطاقة المسكّرة: سبب ليفتحها الزبون --}}
                            @if ($teaserAr !== '')
                                <p class="hive-teaser" x-show="!open"><span aria-hidden="true">✨</span> <x-t :ar="$teaserAr" :en="$teaserEn ?: $teaserAr" /></p>
                            @endif

                            @if ($hasInfo && $specAr->get('ما هو'))
                                <div x-show="open" x-cloak class="hive-reveal hive-what-wrap" style="--i: 0">
                                    <x-t as="p" class="hive-what" :ar="$specAr->get('ما هو')" :en="$specEn->get('What it is') ?? $specAr->get('ما هو')" />
                                </div>
                            @endif
                            <div x-show="open" x-cloak class="hive-reveal hive-sizes-head" style="--i: 1">
                                <x-t as="h4" class="hive-h" ar="🛒 الأحجام والأسعار" en="🛒 Sizes & prices" />
                            </div>

                            <div class="hive-sizes mt-1 space-y-2 flex-1">
                                @foreach ($product['variants'] as $variant)
                                    <div class="rounded-xl p-2 flex flex-col gap-2 border transition-colors duration-300
                                                {{ $variant['status'] === 'available' ? '' : 'opacity-60' }}"
                                         :class="q({{ $variant['id'] }}) > 0 ? 'bg-honey-100 border-honey-400' : 'bg-honey-50/70 border-honey-200/70'">
                                        <div class="flex items-center justify-between gap-1">
                                            <x-t class="text-xs sm:text-sm font-bold text-honey-900" :ar="$variant['labelAr']" :en="$variant['labelEn']" />
                                            @if ($variant['status'] === 'available')
                                                <span class="text-[11px] sm:text-xs font-extrabold text-honey-700 bg-white/80 rounded-full px-2 py-0.5"
                                                      x-text="formatPrice({{ $variant['price'] }}) + (lang === 'ar' ? ' ل.ج' : ' SYP')">{{ number_format($variant['price']) }} ل.ج</span>
                                            @endif
                                        </div>
                                        @if ($variant['status'] === 'available')
                                            @include('partials.trade-price', ['variant' => $variant, 'center' => true])
                                        @endif
                                        <div class="flex items-center justify-center">
                                            @include('partials.qty-control', ['variant' => $variant, 'compact' => true])
                                        </div>
                                        @if ($variant['status'] === 'available' && $variant['stock'] <= 5)
                                            <span class="text-center text-[11px] font-bold text-red-600"
                                                  x-text="lang === 'ar' ? 'بقي {{ $variant['stock'] }} فقط' : 'Only {{ $variant['stock'] }} left'"></span>
                                        @endif
                                    </div>
                                @endforeach
                            </div>

                            @if ($hasInfo)
                                {{-- بعد الأحجام: الفوائد، الاستعمال، التنبيه، ثم سؤال المساعد (تظهر واحدة بعد الأخرى) --}}
                                <div x-show="open" x-cloak class="hive-info">
                                    @if (! empty($product['benefitsAr']))
                                        {{-- الفوائد كشرائح قصيرة؛ الضغط على شريحة يعرض شرحها --}}
                                        <div class="hive-benefits hive-reveal" style="--i: 2" x-data="{ b: 0 }">
                                            <x-t as="h4" class="hive-h" ar="✨ الفوائد" en="✨ Benefits" />
                                            <div class="hive-chips">
                                                @foreach ($product['benefitsAr'] as $i => $benefit)
                                                    @php $benefitEn = $product['benefitsEn'][$i] ?? $benefit; @endphp
                                                    <button type="button" class="hive-chip" :class="b === {{ $i }} ? 'is-active' : ''" @click="b = {{ $i }}">
                                                        <x-t :ar="$benefit['label']" :en="$benefitEn['label']" />
                                                    </button>
                                                @endforeach
                                            </div>
                                            @foreach ($product['benefitsAr'] as $i => $benefit)
                                                @php $benefitEn = $product['benefitsEn'][$i] ?? $benefit; @endphp
                                                <p class="hive-chip-text" x-show="b === {{ $i }}" @if ($i > 0) x-cloak @endif
                                                   x-transition:enter="transition ease-out duration-300" x-transition:enter-start="opacity-0 -translate-y-1" x-transition:enter-end="opacity-100 translate-y-0">
                                                    <x-t :ar="$benefit['text']" :en="$benefitEn['text']" />
                                                </p>
                                            @endforeach
                                        </div>
                                    @endif
                                    @php $next = 3; @endphp
                                    @if ($specAr->get('طريقة الاستعمال'))
                                        <div class="hive-box hive-usage hive-reveal" style="--i: {{ $next }}">
                                            <span class="text-lg leading-none" aria-hidden="true">🥄</span>
                                            <div>
                                                <b><x-t ar="طريقة الاستعمال" en="How to use" /></b>
                                                <x-t as="p" :ar="$specAr->get('طريقة الاستعمال')" :en="$specEn->get('How to use') ?? $specAr->get('طريقة الاستعمال')" />
                                            </div>
                                        </div>
                                    @endif
                                    @if ($specAr->get('تنبيه'))
                                        <div class="hive-box hive-note hive-reveal" style="--i: {{ $next + 1 }}">
                                            <span class="text-lg leading-none" aria-hidden="true">⚠️</span>
                                            <x-t as="p" :ar="$specAr->get('تنبيه')" :en="$specEn->get('Note') ?? $specAr->get('تنبيه')" />
                                        </div>
                                    @endif
                                    <button type="button" class="hive-ask hive-reveal" style="--i: {{ $next + 2 }}"
                                            @click="window.honeyChat && (honeyChat.open(), honeyChat.ask(lang === 'ar' ? @js('احكيلي عن ' . $product['nameAr']) : @js('Tell me about ' . $product['nameEn'])))"
                                            x-text="lang === 'ar' ? '🐝 اسأل المساعد عنه' : '🐝 Ask the assistant'">🐝 اسأل المساعد عنه</button>
                                </div>

                                <button type="button" class="hive-toggle" @click="toggle()" :aria-expanded="open">
                                    <span x-text="lang === 'ar' ? (open ? 'إخفاء الفوائد' : '✨ الفوائد والاستخدام') : (open ? 'Hide benefits' : '✨ Benefits & usage')">{{ app()->getLocale() === 'en' ? '✨ Benefits & usage' : '✨ الفوائد والاستخدام' }}</span>
                                    <svg class="w-3.5 h-3.5 transition-transform duration-300" :class="open ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" d="M19 9l-7 7-7-7"></path></svg>
                                </button>
                            @endif
                        </div>
                    </div>
                </article>
            @endforeach
        </section>

        @include('partials.selection-bar')
    </main>

    <style>
        .hive-grid { grid-auto-flow: row dense; }
        .hive-card { display: flex; flex-direction: column; scroll-margin-top: 92px; }
        .hive-card.is-open { grid-column: span 2; }
        .hive-card-body { display: flex; flex-direction: column; flex: 1; }
        .hive-main { flex: 1; }   /* الزر بأسفل كل بطاقة وبنفس المستوى */
        .hive-media img, .hive-noimg { aspect-ratio: 4 / 3; }
        .hive-toggle { align-self: center; display: inline-flex; align-items: center; gap: .35rem; margin-top: .6rem; padding: .4rem .9rem; border-radius: 999px;
            font-size: 12px; font-weight: 800; color: #3a1a06; background: linear-gradient(135deg, #ffd361, #f2a516); box-shadow: 0 6px 14px -8px rgba(226, 138, 11, .9);
            cursor: pointer; transition: transform .2s, filter .2s; }
        .hive-toggle:hover { transform: translateY(-1px); filter: brightness(1.04); }
        @media (max-width: 639px) { .hive-toggle { white-space: nowrap; font-size: 11px; padding: .35rem .7rem; gap: .25rem; } }

        /* البطاقة المفتوحة (عمودين): صورة صغيرة جنب الاسم و"ما هو"، والباقي تحتهما بعرض البطاقة */
        .hive-card.is-open { padding: .9rem; }
        .hive-card.is-open .hive-card-body { display: grid; grid-template-columns: 116px minmax(0, 1fr); column-gap: .9rem; align-items: start; }
        .hive-card.is-open .hive-main { display: contents; }
        .hive-card.is-open .hive-media { grid-row: span 2; }
        .hive-card.is-open .hive-media img, .hive-card.is-open .hive-noimg { aspect-ratio: 1; }
        .hive-card.is-open .hive-main > * { grid-column: 1 / -1; }
        .hive-card.is-open .hive-main > .hive-name, .hive-card.is-open .hive-main > .hive-what-wrap { grid-column: 2; }
        .hive-card.is-open .hive-name { justify-content: flex-start; text-align: start; min-height: 0; padding: .1rem 0 .2rem; font-family: 'El Messiri', 'Cairo', sans-serif; font-size: clamp(1.15rem, 2vw, 1.45rem); }
        .hive-card.is-open .hive-what { font-size: 13.5px; line-height: 1.8; margin: 0; }
        .hive-card.is-open .hive-main > .hive-sizes-head { margin-top: .8rem; }
        /* الأحجام بسطر: الحجم والسعر على جنب، والكمية على الجنب التاني */
        .hive-card.is-open .hive-sizes { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: .5rem; margin-top: .4rem; }
        .hive-card.is-open .hive-sizes > * { margin: 0; flex-direction: row; flex-wrap: wrap; align-items: center; }
        .hive-card.is-open .hive-sizes > * > :first-child { flex: 1; gap: .6rem; justify-content: flex-start; }
        .hive-card.is-open .hive-sizes > * > span { flex-basis: 100%; } /* سطر السعر التجاري/العرض وسطر "بقي N" */
        .hive-card.is-open .hive-toggle { justify-self: start; align-self: flex-start; background: #fff; border: 1px solid #f5d58f; box-shadow: none; margin-top: .4rem; }

        .hive-info { display: grid; gap: .85rem; margin: .9rem 0 .25rem; }
        .hive-teaser { margin: -.15rem auto .45rem; padding: 0 .3rem; max-width: 100%; text-align: center; font-size: 11.5px; font-weight: 700; line-height: 1.55;
            color: #a16207; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .hive-card.is-open .hive-what { margin-bottom: .6rem; }

        /* محتوى البطاقة المفتوحة يدخل عنصراً بعد عنصر (--i = ترتيبه) */
        .hive-card.is-open .hive-reveal { animation: hiveReveal .5s cubic-bezier(.22, 1, .36, 1) both; animation-delay: calc(var(--i, 0) * 70ms + 120ms); }
        @keyframes hiveReveal { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .hive-card.is-open .hive-sizes { animation: hiveReveal .5s cubic-bezier(.22, 1, .36, 1) both; animation-delay: 260ms; }
        @media (prefers-reduced-motion: reduce) { .hive-card.is-open .hive-reveal, .hive-card.is-open .hive-sizes { animation: none; } }

        /* الشاشة الكبيرة: البطاقة المفتوحة بعمودين من جوّا (الصورة والاسم والأحجام | الفوائد والاستعمال)
           حتى يقرب طولها من البطاقات المجاورة فلا يبقى فراغ */
        @media (min-width: 1024px) {
            .hive-card.is-open .hive-card-body { grid-template-columns: 92px minmax(0, 1fr) minmax(0, 1.15fr); column-gap: 1rem; }
            .hive-card.is-open .hive-media { grid-column: 1; grid-row: 1 / span 2; }
            .hive-card.is-open .hive-main > .hive-name { grid-column: 2; grid-row: 1; }
            .hive-card.is-open .hive-main > .hive-what-wrap { grid-column: 2; grid-row: 2; }
            .hive-card.is-open .hive-main > .hive-sizes-head { grid-column: 1 / 3; grid-row: 3; }
            .hive-card.is-open .hive-main > .hive-sizes { grid-column: 1 / 3; grid-row: 4; grid-template-columns: 1fr; }
            .hive-card.is-open .hive-main > .hive-toggle { grid-column: 1 / 3; grid-row: 5; }
            .hive-card.is-open .hive-main > .hive-info { grid-column: 3; grid-row: 1 / span 6; margin: 0; padding-inline-start: 1rem; border-inline-start: 1px dashed #f3e3bd; }
        }
        /* الموبايل: صورة أصغر جنب الاسم */
        @media (max-width: 639px) { .hive-card.is-open .hive-card-body { grid-template-columns: 88px minmax(0, 1fr); column-gap: .7rem; } }
        .hive-what { font-size: 15px; line-height: 1.9; color: #57534e; font-weight: 600; }
        .hive-h { font-family: 'El Messiri', 'Cairo', sans-serif; font-size: 17px; font-weight: 700; color: #86400e; margin-top: .25rem; }
        .hive-benefits { display: grid; gap: .5rem; }
        .hive-chips { display: flex; flex-wrap: wrap; gap: .4rem; }
        .hive-chip { position: relative; padding: .32rem .75rem; padding-inline-start: 1.7rem; border-radius: 999px; font-size: 12.5px; font-weight: 800; color: #6b3410;
            background: #fff; border: 1px solid #f5d58f; cursor: pointer; transition: background .2s, color .2s, border-color .2s, transform .2s; }
        .hive-chip::before { content: ''; position: absolute; inset-inline-start: .6rem; top: 50%; width: .62rem; height: .7rem; transform: translateY(-50%);
            clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: linear-gradient(145deg, #ffd361, #f2a516 60%, #cf7206); }
        .hive-chip:hover { transform: translateY(-1px); border-color: #f2a516; }
        .hive-chip.is-active { background: linear-gradient(135deg, #ffd361, #f2a516); border-color: transparent; color: #3a1a06; }
        .hive-chip.is-active::before { background: #fff; }
        .hive-chip-text { padding: .55rem .8rem; border-radius: 14px; background: #fff; border: 1px solid rgba(242, 165, 22, .22); font-size: 13.5px; line-height: 1.75; color: #57534e; }
        .hive-box { display: flex; gap: .7rem; align-items: flex-start; padding: .75rem .9rem; border-radius: 16px; font-size: 14px; line-height: 1.8; }
        .hive-usage { background: #fff8ec; border: 1px solid #f5d58f; color: #57311a; }
        .hive-usage b { display: block; color: #86400e; font-size: 13px; }
        .hive-note { background: #fffbeb; border: 1px dashed #f59e0b; color: #92400e; font-weight: 600; font-size: 13px; }
        .hive-ask { justify-self: start; padding: .5rem 1rem; border-radius: 999px; font-size: 13px; font-weight: 800; color: #86400e; background: #fff; border: 1.5px solid #f2a516; cursor: pointer; transition: background .2s; }
        .hive-ask:hover { background: #fff3cf; }

        ::view-transition-group(*) { animation-duration: .5s; animation-timing-function: cubic-bezier(.22, 1, .36, 1); }
        ::view-transition-old(*), ::view-transition-new(*) { height: 100%; }
    </style>
    <script>
        // فتح/إغلاق بطاقة منتج الخلية: تأخذ الصف كاملاً وتنتقل البطاقات لأماكنها الجديدة بنعومة (مثل أنواع العسل)
        function toggleHiveCard(card, el) {
            const opening = !card.open;
            // بطاقة وحدة مفتوحة: فتح بطاقة يسكّر الباقي بنفس الحركة
            const others = opening ? [...document.querySelectorAll('.hive-card.is-open')].filter((c) => c !== el).map((c) => Alpine.$data(c)) : [];
            const apply = () => { others.forEach((o) => { o.open = false; }); card.open = opening; return new Promise((r) => setTimeout(r, 0)); };
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const done = (document.startViewTransition && !reduce) ? document.startViewTransition(apply).finished : apply();
            if (opening) {
                Promise.resolve(done).then(() => {
                    const top = el.getBoundingClientRect().top;
                    if (top < 80 || top > window.innerHeight * .5) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
                });
            }
        }
    </script>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
