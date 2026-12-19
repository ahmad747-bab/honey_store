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

        <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            @foreach ($products as $product)
                <article class="product-card card-honey group p-2.5 sm:p-3 flex flex-col">

                    <div class="relative overflow-hidden rounded-xl sm:rounded-2xl bg-honey-50">
                        @if ($product['image'])
                            <img src="{{ $product['image'] }}" alt="{{ $product['nameAr'] }}" loading="lazy" class="w-full aspect-[4/3] object-cover">
                        @else
                            <div class="w-full aspect-[4/3] grid place-items-center text-5xl">🐝</div>
                        @endif
                        <div class="absolute inset-0 bg-gradient-to-t from-honey-950/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-500"></div>
                        @include('partials.offer-badge', ['offer' => $product['offer'] ?? null, 'style' => 'ribbon'])
                    </div>

                    <x-t as="h3" class="text-center text-sm sm:text-base font-bold text-honey-900 px-1 pt-3 pb-1 min-h-[52px] flex items-center justify-center"
                         :ar="$product['nameAr']" :en="$product['nameEn']" />

                    <div class="mt-1 space-y-2 flex-1">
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
                </article>
            @endforeach
        </section>

        @include('partials.selection-bar')
    </main>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
