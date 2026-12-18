<!DOCTYPE html>
<html lang="ar" dir="rtl"
      x-data="{ lang: localStorage.getItem('esraa_site_lang') || 'ar', toggleLang(){ this.lang = this.lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('esraa_site_lang', this.lang); document.documentElement.lang = this.lang; document.documentElement.dir = this.lang === 'ar' ? 'rtl' : 'ltr'; document.body.dir = this.lang === 'ar' ? 'rtl' : 'ltr'; } }"
      :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'منتجات خلية النحل | عسل إسراء الملكي' : 'Beehive Products | Esraa Royal Honey'"></title>
    @include('partials.head-assets')

    <script>
        function beeProductsPage() {
            return {
                products: [
                    {
                        id: 'bee-royal-jelly',
                        nameAr: 'غذاء ملكي صيني',
                        nameEn: 'Chinese Royal Jelly',
                        image: "{{ asset('images/bee_products_01_royal_jelly_chinese.jpg') }}",
                        options: [
                            { size: '10 غ', sizeEn: '10 g', price: 200, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-palm-pollen',
                        nameAr: 'طلع النخيل',
                        nameEn: 'Date Palm Pollen',
                        image: "{{ asset('images/bee_products_02_palm_pollen.jpg') }}",
                        options: [
                            { size: '10 غ', sizeEn: '10 g', price: 200, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-propolis',
                        nameAr: 'عكبر عدسي',
                        nameEn: 'Lenticular Propolis',
                        image: "{{ asset('images/bee_products_03_lenticular_propolis.jpg') }}",
                        options: [
                            { size: '20 غ', sizeEn: '20 g', price: 400, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-propolis-oil-honey',
                        nameAr: 'زيت العكبر مع العسل',
                        nameEn: 'Propolis Oil with Honey',
                        image: "{{ asset('images/bee_products_04_propolis_oil_honey.jpg') }}",
                        options: [
                            { size: '80 غ', sizeEn: '80 g', price: 350, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-honey-vinegar',
                        nameAr: 'خل العسل',
                        nameEn: 'Honey Vinegar',
                        image: "{{ asset('images/bee_products_05_honey_vinegar.jpg') }}",
                        options: [
                            { size: '500 غ', sizeEn: '500 g', price: 350, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-bread',
                        nameAr: 'خبز النحل',
                        nameEn: 'Bee Bread',
                        image: "{{ asset('images/bee_products_06_bee_bread.jpg') }}",
                        options: [
                            { size: '250 غ', sizeEn: '250 g', price: 980, qty: 0 },
                            { size: '500 غ', sizeEn: '500 g', price: 1900, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-strengthening-mix',
                        nameAr: 'خلطة مقوية',
                        nameEn: 'Strengthening Mix',
                        image: "{{ asset('images/bee_products_07_strengthening_mix.jpg') }}",
                        options: [
                            { size: '185 غ', sizeEn: '185 g', price: 750, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-respiratory-mix',
                        nameAr: 'خلطة تنفسية',
                        nameEn: 'Respiratory Mix',
                        image: "{{ asset('images/bee_products_08_respiratory_mix.jpg') }}",
                        options: [
                            { size: '250 غ', sizeEn: '250 g', price: 600, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-honey-nuts',
                        nameAr: 'عسل بالمكسرات',
                        nameEn: 'Honey with Nuts',
                        image: "{{ asset('images/bee_products_13_honey_with_nuts.jpg') }}",
                        options: [
                            { size: '250 غ', sizeEn: '250 g', price: 650, qty: 0 },
                            { size: '500 غ', sizeEn: '500 g', price: 1300, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-joint-cream',
                        nameAr: 'كريم للمفاصل بسم النحل',
                        nameEn: 'Bee Venom Joint Cream',
                        image: "{{ asset('images/bee_products_09_bee_venom_joint_cream.jpg') }}",
                        options: [
                            { size: '', sizeEn: '', price: 650, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-beauty-cream',
                        nameAr: 'كريم نضارة وجمال',
                        nameEn: 'Beauty and Glow Cream',
                        image: "{{ asset('images/bee_products_10_beauty_glow_cream.jpg') }}",
                        options: [
                            { size: '', sizeEn: '', price: 500, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-skin-cream',
                        nameAr: 'كريم رعاية البشرة بسم النحل',
                        nameEn: 'Bee Venom Skin Care Cream',
                        image: "{{ asset('images/bee_products_11_bee_venom_skin_care_cream.jpg') }}",
                        options: [
                            { size: '', sizeEn: '', price: 500, qty: 0 }
                        ]
                    },
                    {
                        id: 'bee-honeycomb',
                        nameAr: 'شهد العسل',
                        nameEn: 'Honeycomb',
                        image: "{{ asset('images/bee_products_12_honeycomb.jpg') }}",
                        options: [
                            { size: '200 غ', sizeEn: '200 g', price: 500, qty: 0 },
                            { size: '400 غ', sizeEn: '400 g', price: 1000, qty: 0 },
                            { size: '450 غ', sizeEn: '450 g', price: 1100, qty: 0 }
                        ]
                    }
                ],

                get selectedCount() {
                    return this.products.reduce((sum, product) => {
                        return sum + product.options.reduce((count, option) => count + option.qty, 0);
                    }, 0);
                },

                get selectedTotal() {
                    return this.products.reduce((sum, product) => {
                        return sum + product.options.reduce((total, option) => {
                            return total + (option.qty * option.price);
                        }, 0);
                    }, 0);
                },

                addSelectedToCart() {
                    if (!this.selectedCount) {
                        alert(this.lang === 'ar'
                            ? 'اختر كمية منتج واحدة على الأقل أولاً.'
                            : 'Please select at least one item first.');
                        return;
                    }

                    this.products.forEach(product => {
                        product.options.forEach(option => {
                            if (option.qty > 0) {
                                Alpine.store('cart').add({
                                    id: product.id + '-' + (option.sizeEn || 'single'),
                                    nameAr: product.nameAr,
                                    nameEn: product.nameEn,
                                    variantAr: option.size || 'عبوة واحدة',
                                    variantEn: option.sizeEn || 'Single item',
                                    price: option.price
                                }, option.qty);

                                option.qty = 0;
                            }
                        });
                    });

                    Alpine.store('cart').isOpen = true;
                    Alpine.store('cart').checkout = false;
                }
            };
        }
    </script>
</head>

<body class="text-gray-800 min-h-screen">

    @include('partials.site-header', ['subtitleAr' => 'منتجات خلية النحل الطبيعية', 'subtitleEn' => 'Natural Beehive Products'])

    <main x-data="beeProductsPage()" class="max-w-7xl mx-auto px-4 py-8 sm:py-10 space-y-10 pb-40">

        <section class="honey-banner drip overflow-visible rounded-[2rem] shadow-2xl px-5 py-10 sm:py-14 text-center text-white mb-12" style="--drip: #2b1405" data-no-reveal>
            <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
            <div class="relative z-[2] space-y-3">
                <span class="inline-block text-4xl float-slow">🐝</span>
                <h2 class="font-display text-3xl sm:text-4xl font-bold honey-text"
                    x-text="lang === 'ar' ? 'منتجات خلية النحل' : 'Beehive Products'">منتجات خلية النحل</h2>
                <p class="text-honey-100/90 text-sm sm:text-base max-w-xl mx-auto"
                   x-text="lang === 'ar' ? 'تعرّف على منتجاتنا واختر الكمية المناسبة لك.' : 'Explore our products and choose the quantities you need.'"></p>
            </div>
        </section>

        <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">

            <template x-for="product in products" :key="product.id">

                <article class="product-card card-honey group p-2.5 sm:p-3 flex flex-col">

                    <div class="relative overflow-hidden rounded-xl sm:rounded-2xl bg-honey-50">
                        <img :src="product.image"
                             :alt="lang === 'ar' ? product.nameAr : product.nameEn"
                             loading="lazy"
                             class="w-full aspect-[4/3] object-cover">
                        <div class="absolute inset-0 bg-gradient-to-t from-honey-950/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-500"></div>
                    </div>

                    <h3 class="text-center text-sm sm:text-base font-bold text-honey-900 px-1 pt-3 pb-1 min-h-[52px] flex items-center justify-center"
                        x-text="lang === 'ar' ? product.nameAr : product.nameEn">
                    </h3>

                    <div class="mt-1 space-y-2 flex-1">

                        <template x-for="(option,index) in product.options" :key="product.id + '-' + index">

                            <div class="rounded-xl p-2 flex flex-col gap-2 border transition-colors duration-300"
                                 :class="option.qty > 0 ? 'bg-honey-100 border-honey-400' : 'bg-honey-50/70 border-honey-200/70'">

                                <div class="flex items-center justify-between gap-1">
                                    <span class="text-xs sm:text-sm font-bold text-honey-900"
                                          x-text="(lang === 'ar' ? option.size : option.sizeEn) || (lang === 'ar' ? 'عبوة واحدة' : 'Single item')">
                                    </span>
                                    <span class="text-[11px] sm:text-xs font-extrabold text-honey-700 bg-white/80 rounded-full px-2 py-0.5"
                                          x-text="option.price + (lang === 'ar' ? ' ل.ج' : ' SYP')">
                                    </span>
                                </div>

                                <div class="flex items-center justify-center gap-3">
                                    <button type="button"
                                            @click="if(option.qty > 0) option.qty--"
                                            class="w-8 h-8 rounded-full bg-white text-honey-900 border border-honey-200 font-extrabold hover:bg-honey-100 active:scale-90 transition">
                                        −
                                    </button>
                                    <span class="w-7 text-center text-sm font-extrabold text-honey-900"
                                          x-text="option.qty">
                                    </span>
                                    <button type="button"
                                            @click="option.qty++"
                                            class="w-8 h-8 rounded-full bg-gradient-to-br from-honey-400 to-honey-600 text-white font-extrabold shadow hover:shadow-md active:scale-90 transition">
                                        +
                                    </button>
                                </div>
                            </div>

                        </template>

                    </div>
                </article>

            </template>

        </section>

        <!-- شريط ملخص المنتجات المختارة -->
        <section class="fixed bottom-[92px] left-0 right-0 z-40 pr-3 pl-[96px] sm:px-3"
                 x-show="selectedCount > 0"
                 x-cloak
                 x-transition:enter="transition ease-out duration-300"
                 x-transition:enter-start="opacity-0 translate-y-6"
                 x-transition:enter-end="opacity-100 translate-y-0"
                 x-transition:leave="transition ease-in duration-200"
                 x-transition:leave-start="opacity-100 translate-y-0"
                 x-transition:leave-end="opacity-0 translate-y-6"
                 data-no-reveal>

            <div class="selection-bar max-w-xl mx-auto rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-white">
                <div>
                    <p class="text-xs text-honey-200/80"
                       x-text="lang === 'ar' ? 'القطع المختارة والمجموع' : 'Selected items and total'">
                    </p>
                    <p class="font-extrabold text-sm sm:text-base">
                        <span x-text="selectedCount"></span>
                        —
                        <span class="honey-text" x-text="selectedTotal + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')"></span>
                    </p>
                </div>

                <button type="button"
                        @click="addSelectedToCart()"
                        class="btn-honey !py-2.5 !px-5 text-xs sm:text-sm"
                        x-text="lang === 'ar' ? 'إضافة إلى السلة' : 'Add to Cart'">
                </button>
            </div>
        </section>

    </main>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
