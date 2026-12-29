<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}" x-data="{ lang: '{{ app()->getLocale() }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'عسل إسراء الملكي | Esraa Royal Honey' : 'Esraa Royal Honey | Royal Honey'">عسل إسراء الملكي</title>
    @include('partials.head-assets')
    @include('partials.site-css')
</head>
<body class="text-gray-800">

    @include('partials.site-header')
    @include('partials.offer-bar')

    <!-- ===== Hero ===== -->
    <section class="honey-banner drip text-white" style="--drip: #2b1405">
        @include('partials.bees', ['playful' => true])

        <div class="relative z-[2] max-w-6xl mx-auto px-4 pt-12 pb-20 md:pt-16 md:pb-24 grid md:grid-cols-2 gap-10 items-center">
            <div class="space-y-6 text-center md:text-start" data-reveal>
                <span class="inline-flex items-center gap-2 rounded-full border border-honey-300/40 bg-white/10 px-4 py-1.5 text-xs font-bold text-honey-200 backdrop-blur"
                      x-text="lang === 'ar' ? '🐝 منذ عام 1994 — دمشق' : '🐝 Since 1994 — Damascus'"></span>

                <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight">
                    <span class="honey-text" x-text="lang === 'ar' ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'">عسل إسراء الملكي</span>
                </h1>

                <p class="text-honey-100/90 text-base md:text-lg leading-relaxed max-w-xl mx-auto md:mx-0"
                   x-text="lang === 'ar' ? 'نضع بين أيديكم إرثاً يمتد لأكثر من ثلاثين عاماً في تقديم أنقى منتجات العسل وخلية النحل الطبيعية بمعايير جودة ملكية.' : 'We put in your hands a heritage spanning more than thirty years in providing the purest natural honey and beehive products with royal quality standards.'"></p>

                <div class="flex flex-wrap gap-3 justify-center md:justify-start">
                    <a href="{{ url('/honey-types') }}" class="btn-honey">
                        <span>🍯</span><span x-text="lang === 'ar' ? 'تسوّق أنواع العسل' : 'Shop Honey Types'"></span>
                    </a>
                    <a href="{{ url('/bee-products') }}" class="btn-glass">
                        <span>🐝</span><span x-text="lang === 'ar' ? 'منتجات الخلية' : 'Beehive Products'"></span>
                    </a>
                </div>
            </div>

            <div class="relative" data-reveal>
                <div class="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-tr from-honey-500/40 to-honey-200/10 blur-2xl"></div>
                <div class="float-slow relative rounded-[2rem] overflow-hidden border-4 border-honey-300/40 shadow-2xl bg-black/40">
                    <img src="{{ asset('images/hero.banner.jpg') }}" alt="عسل إسراء الملكي" class="w-full max-h-[440px] object-contain">
                </div>
                <span class="falling-drop" style="top: 100%; inset-inline-start: 22%;"></span>
                <span class="falling-drop" style="top: 100%; inset-inline-start: 68%; animation-delay: 1.7s;"></span>
            </div>
        </div>
    </section>

    <main class="max-w-6xl mx-auto px-4 pt-20 pb-10 space-y-16">

        {{-- شريط العروض: يظهر فقط عند وجود عرض ساري --}}
        @if ($topOffer)
            <a href="{{ route('offers') }}" class="of-strip" data-offers-strip>
                @if ($topOffer['image'])
                    <img src="{{ $topOffer['image'] }}" alt="">
                @endif
                <span class="of-strip-text">
                    <x-t as="b" :ar="'🔥 خصم ' . $topOffer['offer']['maxPercent'] . '% على ' . $topOffer['nameAr']" :en="'🔥 ' . $topOffer['offer']['maxPercent'] . '% off ' . $topOffer['nameEn']" />
                    <x-t as="small" :ar="$offerCount > 1 ? 'وعروض تانية ناطرتك' : 'لفترة محدودة'" :en="$offerCount > 1 ? 'and more offers waiting for you' : 'For a limited time'" />
                </span>
                @include('partials.offer-countdown', ['endsAt' => $topOffer['endsAt'], 'size' => 'sm'])
                <x-t as="span" class="of-strip-go" ar="شوف العروض" en="See offers" />
            </a>
            <style>
                .of-strip { display: flex; flex-wrap: wrap; align-items: center; gap: .8rem 1.1rem; padding: .8rem 1rem; border-radius: 1.4rem; background: linear-gradient(135deg, #fff6dc, #ffe6ad); border: 1px solid #f3cf7a;
                    box-shadow: 0 16px 34px -22px rgba(180, 95, 6, .8); color: #5b2c0a; transition: transform .25s, box-shadow .25s; }
                .of-strip:hover { transform: translateY(-2px); box-shadow: 0 22px 40px -22px rgba(180, 95, 6, .9); }
                .of-strip img { width: 58px; height: 58px; border-radius: 1rem; object-fit: cover; }
                .of-strip-text { flex: 1 1 190px; display: grid; }
                .of-strip-text b { font-weight: 900; }
                .of-strip-text small { font-size: 12px; font-weight: 700; color: #92560f; }
                .of-strip-go { padding: .55rem 1.1rem; border-radius: 999px; font-size: 13px; font-weight: 900; color: #fff; background: linear-gradient(135deg, #b45309, #7c2d12); }
                @media (max-width: 639px) { .of-strip { justify-content: center; } .of-strip-text { flex-basis: 60%; } }
            </style>
        @endif

        <!-- ===== أرقام سريعة ===== -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            @foreach ([
                ['n' => '30+', 'ar' => 'عاماً من الخبرة', 'en' => 'Years of Experience', 'icon' => '🏆'],
                ['n' => (string) $honeyCount, 'ar' => 'نوعاً من العسل', 'en' => 'Honey Varieties', 'icon' => '🍯'],
                ['n' => (string) $hiveCount, 'ar' => 'منتجاً من الخلية', 'en' => 'Hive Products', 'icon' => '🐝'],
                ['n' => '100%', 'ar' => 'طبيعي وصافٍ', 'en' => 'Pure & Natural', 'icon' => '🌼'],
            ] as $stat)
                <div class="card-honey p-5 text-center">
                    <div class="text-2xl mb-1">{{ $stat['icon'] }}</div>
                    <div class="font-display text-3xl font-bold honey-text-dark">{{ $stat['n'] }}</div>
                    <div class="text-xs sm:text-sm font-semibold text-honey-800" x-text="lang === 'ar' ? @js($stat['ar']) : @js($stat['en'])">{{ $stat['ar'] }}</div>
                </div>
            @endforeach
        </div>

        <!-- ===== تسوّق حسب الفئة ===== -->
        <section class="space-y-6">
            <h2 class="font-display text-3xl font-bold text-center honey-text-dark" x-text="lang === 'ar' ? 'تسوّق من مجموعتنا' : 'Shop Our Collection'"></h2>
            <div class="grid md:grid-cols-2 gap-6">
                <a href="{{ url('/honey-types') }}" class="card-honey zoom-img group relative block overflow-hidden !rounded-3xl h-64">
                    <img src="{{ asset('images/honey_5_1.jpg') }}" alt="" class="absolute inset-0 w-full h-full object-cover">
                    <div class="absolute inset-0 bg-gradient-to-t from-honey-950/90 via-honey-950/40 to-transparent"></div>
                    <div class="absolute bottom-0 inset-x-0 p-6 text-white">
                        <h3 class="font-display text-2xl font-bold" x-text="lang === 'ar' ? 'أنواع العسل الملكي' : 'Royal Honey Types'"></h3>
                        <p class="text-sm text-honey-100/90" x-text="lang === 'ar' ? '{{ $honeyCount }} نوعاً من العسل الطبيعي بأحجام متعددة' : '{{ $honeyCount }} natural honey varieties in multiple sizes'"></p>
                        <span class="mt-3 inline-flex items-center gap-1 text-honey-300 font-bold text-sm group-hover:gap-3 transition-all" x-text="lang === 'ar' ? 'تسوّق الآن ←' : 'Shop now →'"></span>
                    </div>
                </a>
                <a href="{{ url('/bee-products') }}" class="card-honey zoom-img group relative block overflow-hidden !rounded-3xl h-64">
                    <img src="{{ asset('images/bee_products_12_honeycomb.jpg') }}" alt="" class="absolute inset-0 w-full h-full object-cover">
                    <div class="absolute inset-0 bg-gradient-to-t from-honey-950/90 via-honey-950/40 to-transparent"></div>
                    <div class="absolute bottom-0 inset-x-0 p-6 text-white">
                        <h3 class="font-display text-2xl font-bold" x-text="lang === 'ar' ? 'منتجات خلية النحل' : 'Beehive Products'"></h3>
                        <p class="text-sm text-honey-100/90" x-text="lang === 'ar' ? 'غذاء ملكي، عكبر، خبز نحل، شهد وأكثر' : 'Royal jelly, propolis, bee bread, honeycomb & more'"></p>
                        <span class="mt-3 inline-flex items-center gap-1 text-honey-300 font-bold text-sm group-hover:gap-3 transition-all" x-text="lang === 'ar' ? 'تسوّق الآن ←' : 'Shop now →'"></span>
                    </div>
                </a>
            </div>
        </section>

        <!-- ===== عن الشركة ===== -->
        <section class="space-y-6">
            <h2 class="font-display text-3xl font-bold text-center honey-text-dark" x-text="lang === 'ar' ? 'تعرّف علينا' : 'Get to Know Us'"></h2>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">

                <!-- Card 1: لمحة عن الشركة -->
                <div x-data="{ open: false }" class="card-honey p-6 flex flex-col justify-between">
                    <div>
                        <div class="flex items-center gap-4 mb-4">
                            <span class="hex-badge">🏛️</span>
                            <h3 class="text-xl font-bold text-honey-900" x-text="lang === 'ar' ? 'لمحة عن الشركة' : 'Company Overview'"></h3>
                        </div>
                        <p class="text-gray-600 text-sm leading-relaxed" x-text="lang === 'ar' ? 'تأسست عسل إسراء الملكي في دمشق عام 1994، انطلاقًا من شغف حقيقي بعالم النحل. بدأت الفكرة أثناء دراسة مؤسس الشركة للهندسة الزراعية...' : 'Esraa Royal Honey was established in Damascus in 1994, driven by a true passion for the world of bees. The idea started during the founders studies in agricultural engineering...'"></p>
                        <div x-show="open" x-transition class="mt-3 text-gray-600 text-sm leading-relaxed space-y-2">
                            <p x-text="lang === 'ar' ? 'على مدار أكثر من ثلاثة عقود، واصلت الشركة تطوير خبراتها في تربية النحل وإنتاج وتسويق منتجات الخلية، مع الالتزام بأعلى معايير الجودة في جميع مراحل الإنتاج، بدءًا من رعاية النحل واختيار المراعي المناسبة، وصولًا إلى التعبئة والتغليف والتوزيع.' : 'Over more than three decades, the company has continued to develop its expertise in beekeeping, production, and marketing of hive products, adhering to the highest quality standards.'"></p>
                            <p x-text="lang === 'ar' ? 'تقدم الشركة مجموعة متكاملة من منتجات خلية النحل، تشمل أنواعًا متعددة من العسل الطبيعي، وغذاء الملكات، وشهد العسل، وشمع النحل، وغبار الطلع، وخبز النحل، والعكبر بمختلف أنواعه، وخل العسل، وسم النحل، بالإضافة إلى كريمات ومنتجات تجميل ومقويات غذائية متنوعة.' : 'The company offers an integrated range of beehive products, including various types of natural honey, royal jelly, honeycomb, beeswax, pollen, bee bread, propolis, honey vinegar, and bee venom.'"></p>
                        </div>
                    </div>
                    <button @click="open = !open" class="mt-4 self-start text-honey-700 font-bold text-sm hover:text-honey-900 transition">
                        <span x-text="lang === 'ar' ? (open ? 'إخفاء التفاصيل ▲' : 'اقرأ المزيد ▼') : (open ? 'Hide Details ▲' : 'Read More ▼')"></span>
                    </button>
                </div>

                <!-- Card 2: رؤية الشركة -->
                <div x-data="{ open: false }" class="card-honey p-6 flex flex-col justify-between">
                    <div>
                        <div class="flex items-center gap-4 mb-4">
                            <span class="hex-badge">👁️</span>
                            <h3 class="text-xl font-bold text-honey-900" x-text="lang === 'ar' ? 'رؤية الشركة' : 'Company Vision'"></h3>
                        </div>
                        <p class="text-gray-600 text-sm leading-relaxed" x-text="lang === 'ar' ? 'أن تكون عسل إسراء الملكي الاسم الأول الذي يثق به العملاء في مجال منتجات خلية النحل داخل سوريا وخارجها...' : 'To be Esraa Royal Honey the first trusted name by customers in the field of beehive products inside and outside Syria...'"></p>
                        <div x-show="open" x-transition class="mt-3 text-gray-600 text-sm leading-relaxed">
                            <p x-text="lang === 'ar' ? 'أن توسع حضورها في الأسواق العربية والدولية من خلال تقديم منتجات طبيعية موثوقة تجمع بين الجودة والخبرة والابتكار، مع المحافظة على أصالة المهنة واحترام الطبيعة.' : 'To expand its presence in Arab and international markets by offering reliable natural products combining quality, experience, and innovation, while preserving tradition and nature.'"></p>
                        </div>
                    </div>
                    <button @click="open = !open" class="mt-4 self-start text-honey-700 font-bold text-sm hover:text-honey-900 transition">
                        <span x-text="lang === 'ar' ? (open ? 'إخفاء التفاصيل ▲' : 'اقرأ المزيد ▼') : (open ? 'Hide Details ▲' : 'Read More ▼')"></span>
                    </button>
                </div>

                <!-- Card 3: مهمة الشركة وطريقة العمل -->
                <div x-data="{ open: false }" class="card-honey p-6 flex flex-col justify-between">
                    <div>
                        <div class="flex items-center gap-4 mb-4">
                            <span class="hex-badge">🌸</span>
                            <h3 class="text-xl font-bold text-honey-900" x-text="lang === 'ar' ? 'مهمة الشركة وطريقة العمل' : 'Mission & Working Method'"></h3>
                        </div>
                        <p class="text-gray-600 text-sm leading-relaxed" x-text="lang === 'ar' ? 'نسعى إلى توفير منتجات طبيعية من خلية النحل تتميز بالجودة والنقاء، من خلال الاهتمام بالنحل ورعايته واختيار أفضل المراعي...' : 'We strive to provide natural beehive products characterized by quality and purity, through careful beekeeping and selecting the best pastures...'"></p>
                        <div x-show="open" x-transition class="mt-3 text-gray-600 text-sm leading-relaxed space-y-2">
                            <p><strong x-text="lang === 'ar' ? 'طريقة العمل:' :  'Working Method:'"></strong> <span x-text="lang === 'ar' ? 'تبدأ رحلتنا بالعناية المستمرة بخلايا النحل ومتابعتها وفق أسس علمية دقيقة، ثم يتم نقلها إلى المراعي الغنية بالأزهار المتنوعة.' : 'Our journey begins with continuous care of beehives based on precise scientific foundations, then moving them to diverse floral pastures.'"></span></p>
                            <p x-text="lang === 'ar' ? 'بعد اكتمال الموسم، تُقطف منتجات الخلية بعناية وبأسلوب يضمن الحفاظ على جودتها الطبيعية، ثم تمر بعمليات الفرز والتجهيز والتعبئة ضمن عبوات متعددة الأحجام.' : 'After the season is complete, hive products are carefully harvested to preserve natural quality, then sorted, processed, and packaged in various sizes.'"></p>
                        </div>
                    </div>
                    <button @click="open = !open" class="mt-4 self-start text-honey-700 font-bold text-sm hover:text-honey-900 transition">
                        <span x-text="lang === 'ar' ? (open ? 'إخفاء التفاصيل ▲' : 'اقرأ المزيد ▼') : (open ? 'Hide Details ▲' : 'Read More ▼')"></span>
                    </button>
                </div>

                <!-- Card 4: أهداف الشركة -->
                <div x-data="{ open: false }" class="card-honey p-6 flex flex-col justify-between">
                    <div>
                        <div class="flex items-center gap-4 mb-4">
                            <span class="hex-badge">🎯</span>
                            <h3 class="text-xl font-bold text-honey-900" x-text="lang === 'ar' ? 'أهداف الشركة' : 'Company Goals'"></h3>
                        </div>
                        <p class="text-gray-600 text-sm leading-relaxed" x-text="lang === 'ar' ? 'تقديم منتجات طبيعية عالية الجودة تلبي تطلعات العملاء، والحفاظ على أعلى معايير الجودة والسلامة...' : 'Providing high-quality natural products that meet customer aspirations, and maintaining the highest standards of quality and safety...'"></p>
                        <div x-show="open" x-transition class="mt-3 text-gray-600 text-sm leading-relaxed">
                            <ul class="list-disc list-inside space-y-1 text-sm">
                                <li x-text="lang === 'ar' ? 'تطوير منتجات جديدة مستمدة من خلية النحل بما يواكب احتياجات السوق.' : 'Developing new beehive-derived products to match market needs.'"></li>
                                <li x-text="lang === 'ar' ? 'توسيع شبكة التوزيع داخل سوريا وخارجها.' : 'Expanding the distribution network inside and outside Syria.'"></li>
                                <li x-text="lang === 'ar' ? 'بناء علاقة طويلة الأمد مع العملاء تقوم على الثقة والمصداقية.' : 'Building long-term customer relationships based on trust and credibility.'"></li>
                                <li x-text="lang === 'ar' ? 'دعم قطاع تربية النحل والمحافظة على استدامته.' : 'Supporting the beekeeping sector and maintaining its sustainability.'"></li>
                            </ul>
                        </div>
                    </div>
                    <button @click="open = !open" class="mt-4 self-start text-honey-700 font-bold text-sm hover:text-honey-900 transition">
                        <span x-text="lang === 'ar' ? (open ? 'إخفاء التفاصيل ▲' : 'اقرأ المزيد ▼') : (open ? 'Hide Details ▲' : 'Read More ▼')"></span>
                    </button>
                </div>
            </div>
        </section>

        <!-- ===== لماذا عسل إسراء الملكي؟ ===== -->
        <section class="honey-banner overflow-hidden rounded-[2rem] p-8 md:p-10 text-white shadow-2xl">
            @include('partials.bees')
            <div class="relative z-[2] space-y-6">
                <h2 class="font-display text-3xl font-bold text-center honey-text" x-text="lang === 'ar' ? 'لماذا عسل إسراء الملكي؟' : 'Why Esraa Royal Honey?'"></h2>
                <p class="text-honey-100/90 text-center max-w-2xl mx-auto leading-relaxed" x-text="lang === 'ar' ? 'لأننا نؤمن أن الجودة الحقيقية تبدأ من خلية النحل، ونحرص على أن تنعكس في كل منتج يصل إلى عملائنا. خبرة تمتد منذ عام 1994.' : 'Because we believe true quality starts from the beehive, and we ensure it is reflected in every product reaching our customers. Experience since 1994.'"></p>
                <div class="grid sm:grid-cols-2 gap-4">
                    @foreach ([
                        ['ar' => 'منتجات طبيعية يتم إنتاجها بعناية مع الحفاظ على خصائصها.', 'en' => 'Carefully produced natural products preserving their properties.'],
                        ['ar' => 'مناحل تُنقل إلى مراعي متنوعة لاختيار أفضل مصادر الرحيق.', 'en' => 'Apiaries moved to diverse pastures to select the best nectar sources.'],
                        ['ar' => 'تشكيلة متكاملة من منتجات خلية النحل لتلبية جميع الاحتياجات.', 'en' => 'Comprehensive assortment of beehive products to meet all needs.'],
                        ['ar' => 'رقابة دقيقة على جميع مراحل الإنتاج بدءاً من الرعاية للتعبئة.', 'en' => 'Strict control over all production stages from care to packaging.'],
                    ] as $point)
                        <div class="flex items-start gap-3 rounded-2xl bg-white/10 border border-honey-300/20 p-4 backdrop-blur transition hover:bg-white/15">
                            <span class="shrink-0 w-7 h-7 rounded-full bg-honey-400 text-honey-950 grid place-items-center font-bold">✓</span>
                            <span class="text-sm leading-relaxed" x-text="lang === 'ar' ? @js($point['ar']) : @js($point['en'])">{{ $point['ar'] }}</span>
                        </div>
                    @endforeach
                </div>
            </div>
        </section>
    </main>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
