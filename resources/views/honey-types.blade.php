<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}" x-data="{ lang: '{{ app()->getLocale() }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'أنواع العسل الملكي | عسل إسراء الملكي' : 'Royal Honey Types | Esraa Royal Honey'">أنواع العسل الملكي | عسل إسراء الملكي</title>
    @include('partials.head-assets')
    @include('partials.site-css')
</head>
<body class="text-gray-800">

    @include('partials.site-header', ['subtitleAr' => 'أنواع العسل الملكي العلاجي', 'subtitleEn' => 'Royal Therapeutic Honey Types'])
    @include('partials.offer-bar')

    {{-- المنتجات والأسعار والمخزون من قاعدة البيانات (StoreController@honeyTypes) --}}
    <main x-data="catalogPage(@js($products))" class="max-w-6xl mx-auto px-4 py-8 sm:py-10 space-y-10 pb-40 md:pb-28">

        <section class="honey-banner drip rounded-[2rem] shadow-2xl px-5 py-10 sm:py-14 text-center text-white mb-12" data-no-reveal>
            <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
            <div class="relative z-[2] space-y-3">
                <span class="inline-block text-4xl float-slow">🍯</span>
                <x-t as="h2" class="font-display text-3xl md:text-5xl font-bold honey-text"
                     ar="مجموعة العسل الملكي الفاخر" en="Luxury Royal Honey Collection" />
                <x-t as="p" class="text-honey-100/90 text-sm md:text-base max-w-xl mx-auto"
                     ar="اكتشف أنواع العسل الطبيعي الصافي بجميع أوزانها وفوائدها العلاجية الملكية."
                     en="Discover pure natural honey types with all weights and royal therapeutic benefits." />
            </div>
        </section>

        @if ($products->isEmpty())
            <div class="card-honey p-10 text-center space-y-2">
                <div class="text-5xl">🍯</div>
                <x-t as="p" class="font-bold text-honey-900" ar="لا توجد أنواع عسل معروضة حالياً." en="No honey types are listed at the moment." />
            </div>
        @endif

        <div class="grid grid-cols-1 md:grid-cols-2 md:grid-flow-row-dense gap-8">
            @foreach ($products as $product)
                <div id="product-{{ $product['slug'] }}" x-data="{ open: location.hash === '#product-{{ $product['slug'] }}', toggle() { toggleHoneyCard(this, $el); } }"
                     class="honey-card card-honey overflow-hidden flex flex-col justify-between relative"
                     :class="open ? 'md:col-span-2 is-open' : ''"
                     style="view-transition-name: honey-card-{{ $loop->index }}">
                    @include('partials.offer-badge', ['offer' => $product['offer'] ?? null, 'style' => 'ribbon'])
                    <div class="p-6 flex flex-col space-y-4">
                        <div class="flex flex-col sm:flex-row items-center gap-6">
                            <div class="zoom-img w-40 h-40 shrink-0 rounded-[1.75rem] overflow-hidden shadow-lg ring-4 ring-honey-200/70 bg-honey-50 flex items-center justify-center">
                                @if ($product['image'])
                                    <img src="{{ $product['image'] }}" alt="{{ $product['nameAr'] }}" loading="lazy" class="w-full h-full object-cover">
                                @else
                                    <span class="text-5xl">🍯</span>
                                @endif
                            </div>
                            <div class="text-start space-y-2 flex-1 w-full">
                                <x-t as="h3" class="font-display text-2xl font-bold honey-text-dark" :ar="$product['nameAr']" :en="$product['nameEn']" />
                                @include('partials.offer-badge', ['offer' => $product['offer'] ?? null, 'style' => 'line'])

                                @if (! empty($product['benefitsAr']))
                                    <div class="text-xs text-gray-700 space-y-1 bg-honey-50/80 p-3 rounded-xl border border-honey-200">
                                        @foreach ($product['benefitsAr'] as $i => $benefit)
                                            @php $benefitEn = $product['benefitsEn'][$i] ?? $benefit; @endphp
                                            <p>
                                                @if ($benefit['label'] !== '')
                                                    <strong><x-t :ar="$benefit['label'] . ':'" :en="$benefitEn['label'] . ':'" /></strong>
                                                @endif
                                                <x-t :ar="$benefit['text']" :en="$benefitEn['text']" />
                                            </p>
                                        @endforeach
                                    </div>
                                @endif
                            </div>
                        </div>
                        <div class="pt-2 flex justify-center">
                            <button type="button" @click="toggle()" :aria-expanded="open" class="btn-honey !py-2.5 !px-6 text-sm cursor-pointer">
                                <span x-text="lang === 'ar' ? (open ? 'إخفاء التفاصيل والأسعار' : 'اقرأ المزيد & الأسعار') : (open ? 'Hide details & prices' : 'Read more & prices')">{{ app()->getLocale() === 'en' ? 'Read more & prices' : 'اقرأ المزيد & الأسعار' }}</span>
                                <svg class="w-4 h-4 transition-transform duration-300" :class="open ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                            </button>
                        </div>
                    </div>

                    <div x-show="open" x-cloak
                         x-transition:enter="transition ease-out duration-500" x-transition:enter-start="opacity-0 -translate-y-3" x-transition:enter-end="opacity-100 translate-y-0"
                         class="honey-details bg-gradient-to-b from-honey-50 to-white border-t border-honey-200 p-6 grid grid-cols-1 md:grid-cols-2 md:grid-rows-[auto_1fr] gap-6 items-start">
                        @if ($product['detailImage'])
                            <div class="md:order-2 relative w-full h-48 sm:h-52 md:h-64 rounded-2xl overflow-hidden shadow-inner border border-honey-300 bg-honey-100 isolate">
                                {{-- خلفية مغبّشة من نفس الصورة تملأ الفراغ، والصورة فوقها مكبّرة 12% --}}
                                <img src="{{ $product['detailImage'] }}" alt="" aria-hidden="true" loading="lazy" class="absolute inset-0 w-full h-full object-cover scale-125 blur-xl opacity-80 saturate-150">
                                <div class="absolute inset-0 bg-gradient-to-t from-honey-900/15 via-transparent to-white/10"></div>
                                <img src="{{ $product['detailImage'] }}" alt="{{ $product['nameAr'] }}" loading="lazy" class="relative block h-full w-auto max-w-full mx-auto object-contain scale-[1.12]" style="-webkit-mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent); mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);">
                            </div>
                        @endif

                        @php
                            // "أطيب طريقة" تنعرض بمربع لحالها تحت الأحجام، مو كسطر بين المواصفات
                            $specsAr = collect($product['specsAr'] ?? []);
                            $bestWayIndex = $specsAr->search(fn ($s) => ($s['label'] ?? '') === 'أطيب طريقة');
                            $bestWayAr = $bestWayIndex !== false ? $specsAr[$bestWayIndex]['text'] : null;
                            $bestWayEn = $bestWayIndex !== false ? ($product['specsEn'][$bestWayIndex]['text'] ?? $bestWayAr) : null;
                        @endphp
                        <div class="space-y-3 md:order-1 md:row-span-2">
                            <x-t as="h4" class="font-bold text-honey-900 border-b border-honey-300 pb-1 text-lg"
                                 ar="الأحجام المتوفرة والأسعار:" en="Available sizes & prices:" />
                            <div class="grid grid-cols-1 gap-3">
                                @foreach ($product['variants'] as $variant)
                                    <div class="bg-white/90 p-3 rounded-2xl border flex items-center justify-between gap-2 shadow-sm transition
                                                {{ $variant['status'] === 'available' ? 'border-honey-200 hover:border-honey-400 hover:shadow' : 'border-gray-200 opacity-60' }}"
                                         :class="q({{ $variant['id'] }}) > 0 ? '!border-honey-500 !bg-honey-50' : ''">
                                        <div class="flex items-center gap-3 min-w-0">
                                            <div class="w-16 h-16 bg-honey-50 rounded-lg overflow-hidden border border-honey-200 shrink-0">
                                                @if ($variant['image'] ?? $product['image'])
                                                    <img src="{{ $variant['image'] ?? $product['image'] }}" alt="{{ $variant['labelAr'] }}" loading="lazy" class="w-full h-full object-cover">
                                                @endif
                                            </div>
                                            <div class="min-w-0">
                                                <x-t class="font-bold text-honey-900 block text-sm" :ar="$variant['labelAr']" :en="$variant['labelEn']" />
                                                <x-t class="text-xs text-honey-600 block" ar="عبوة زجاجية" en="Glass jar" />
                                                @if ($variant['status'] === 'available')
                                                    <span class="text-xs font-bold text-honey-700"
                                                          x-text="formatPrice({{ $variant['price'] }}) + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')">{{ number_format($variant['price']) }} ليرة جديدة</span>
                                                    @include('partials.trade-price', ['variant' => $variant])
                                                    @if ($variant['stock'] <= 5)
                                                        <span class="block text-[11px] font-bold text-red-600"
                                                              x-text="lang === 'ar' ? 'بقي {{ $variant['stock'] }} فقط' : 'Only {{ $variant['stock'] }} left'"></span>
                                                    @endif
                                                @else
                                                    <x-t class="text-xs font-bold text-red-600 block" ar="غير متوفر حالياً" en="Currently unavailable" />
                                                @endif
                                            </div>
                                        </div>
                                        @include('partials.qty-control', ['variant' => $variant])
                                    </div>
                                @endforeach
                            </div>

                            {{-- بالفراغ اللي تحت الأحجام: أطيب طريقة، حتى يبين كل شي بشاشة وحدة --}}
                            @if ($bestWayAr)
                                <div class="honey-bestway">
                                    <span class="honey-bestway-icon" aria-hidden="true">🥄</span>
                                    <div>
                                        <b><x-t ar="أطيب طريقة" en="Best way to enjoy" /></b>
                                        <x-t as="p" :ar="$bestWayAr" :en="$bestWayEn" />
                                    </div>
                                </div>
                            @endif
                        </div>

                        {{-- المواصفات، وتحتها زر المساعد (بالفراغ اللي تحت المواصفات) --}}
                        <div class="md:order-3 space-y-4">
                            @if ($specsAr->count() > ($bestWayAr ? 1 : 0))
                                <div class="bg-white p-4 rounded-2xl border border-honey-200 space-y-2 text-sm text-gray-700">
                                    <x-t as="h4" class="font-bold text-honey-900 border-b pb-1"
                                         :ar="'مواصفات ' . $product['nameAr'] . ':'" :en="$product['nameEn'] . ' specifications:'" />
                                    @foreach ($specsAr as $i => $spec)
                                        @continue($i === $bestWayIndex)
                                        @php $specEn = $product['specsEn'][$i] ?? $spec; @endphp
                                        <p>
                                            @if ($spec['label'] !== '')
                                                <strong><x-t :ar="$spec['label'] . ':'" :en="$specEn['label'] . ':'" /></strong>
                                            @endif
                                            <x-t :ar="$spec['text']" :en="$specEn['text']" />
                                        </p>
                                    @endforeach
                                </div>
                            @endif
                            <div class="flex justify-center">
                                <button type="button" class="honey-ask"
                                        @click="window.honeyChat && (honeyChat.open(), honeyChat.ask(lang === 'ar' ? @js('احكيلي عن ' . $product['nameAr']) : @js('Tell me about ' . $product['nameEn'])))"
                                        x-text="lang === 'ar' ? '🐝 اسأل المساعد عنه' : '🐝 Ask the assistant'">🐝 اسأل المساعد عنه</button>
                            </div>
                        </div>
                    </div>
                </div>
            @endforeach
        </div>

        @if ($products->isNotEmpty())
            <p class="honey-baby-note">
                <span aria-hidden="true">🍼</span>
                <x-t ar="ملاحظة لطيفة: العسل لا يُقدَّم للأطفال دون عمر السنة." en="A gentle note: honey is not given to babies under one year old." />
            </p>
        @endif

        @include('partials.selection-bar')
    </main>

    <style>
        .honey-card { scroll-margin-top: 92px; }
        /* أطيب طريقة + اسأل المساعد: نفس ستايل منتجات الخلية */
        .honey-bestway { display: flex; gap: .7rem; align-items: flex-start; padding: .8rem 1rem; border-radius: 1rem;
            background: #fff8ec; border: 1px solid #f5d58f; color: #57311a; font-size: 14px; line-height: 1.85; }
        .honey-bestway b { display: block; color: #86400e; font-size: 13.5px; }
        .honey-bestway-icon { font-size: 1.15rem; line-height: 1.6; }
        .honey-ask { padding: .55rem 1.2rem; border-radius: 999px; font-size: 13.5px; font-weight: 800; color: #86400e; background: #fff;
            border: 1.5px solid #f2a516; cursor: pointer; transition: background .2s, transform .2s; }
        .honey-ask:hover { background: #fff3cf; transform: translateY(-1px); }
        .honey-baby-note { display: flex; align-items: center; justify-content: center; gap: .4rem; width: fit-content; max-width: 100%; margin: 2rem auto 0;
            padding: .45rem 1rem; border-radius: 999px; font-size: 12.5px; font-weight: 700; color: #92400e; background: rgba(255, 248, 236, .85); border: 1px dashed #f5d58f; }
        ::view-transition-group(*) { animation-duration: .5s; animation-timing-function: cubic-bezier(.22, 1, .36, 1); }
        ::view-transition-old(*), ::view-transition-new(*) { height: 100%; }
    </style>
    <script>
        // فتح/إغلاق بطاقة العسل: تأخذ عرض الصف كاملاً، وتنتقل البطاقات لأماكنها الجديدة بنعومة
        function toggleHoneyCard(card, el) {
            const opening = !card.open;
            // Alpine يحدّث الصفحة في microtask؛ لا ننتظر $nextTick لأنه ينتظر إطار رسم متوقف أثناء الانتقال
            const apply = () => { card.open = opening; return new Promise(r => setTimeout(r, 0)); };
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const done = (document.startViewTransition && !reduce)
                ? document.startViewTransition(apply).finished
                : apply();
            if (opening) {
                Promise.resolve(done).then(() => {
                    const top = el.getBoundingClientRect().top;
                    if (top < 80 || top > window.innerHeight * .5) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
                });
            }
        }
    </script>
    @include('partials.open-linked-card')
    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
