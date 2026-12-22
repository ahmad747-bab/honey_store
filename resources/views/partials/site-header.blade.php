{{--
    الهيدر الموحّد لكل الصفحات.
    متغيرات اختيارية: $subtitleAr و $subtitleEn (السطر الصغير تحت اسم المتجر).
--}}
@php
    $subtitleAr = $subtitleAr ?? 'أكثر من ثلاثة عقود في إنتاج أجود منتجات خلية النحل';
    $subtitleEn = $subtitleEn ?? 'Over three decades of the finest beehive products';
    $navLinks = [
        ['url' => url('/'), 'active' => request()->is('/'), 'ar' => 'الرئيسية', 'en' => 'Home'],
        ['url' => url('/honey-types'), 'active' => request()->is('honey-types'), 'ar' => 'أنواع العسل', 'en' => 'Honey Types'],
        ['url' => url('/bee-products'), 'active' => request()->is('bee-products'), 'ar' => 'منتجات الخلية', 'en' => 'Bee Products'],
        ['url' => route('offers'), 'active' => request()->is('offers'), 'ar' => '🔥 العروض', 'en' => '🔥 Offers', 'wide' => true],
        ['url' => url('/about'), 'active' => request()->is('about', 'vision', 'mission', 'goals', 'why'), 'ar' => 'من نحن', 'en' => 'About'],
        ['url' => route('assistant'), 'active' => request()->is('assistant'), 'ar' => '✨ المساعد الذكي', 'en' => '✨ AI Assistant', 'ai' => true],
    ];
@endphp

<div class="scroll-progress" aria-hidden="true"></div>

<header class="site-header sticky top-0 z-50">
    <div class="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex justify-between items-center gap-2 sm:gap-3">
        <a href="{{ url('/') }}" class="royal-brand-group flex items-center gap-3 min-w-0">
            <span class="logo-ring royal-logo-ring shrink-0 shadow-lg">
                <img src="{{ asset('images/logo.jpg') }}" alt="لوجو عسل إسراء الملكي"
                     class="block w-9 h-9 sm:w-12 sm:h-12 object-cover rounded-full border-2 border-white">
            </span>
            <span class="min-w-0 md:max-lg:hidden">
                <span class="royal-brand-title block font-display text-[15px] sm:text-lg lg:text-xl font-bold honey-text-dark leading-tight whitespace-nowrap truncate"
                      x-text="lang === 'ar' ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'">{{ app()->getLocale() === 'en' ? 'Esraa Royal Honey' : 'عسل إسراء الملكي' }}</span>
                <span class="hidden lg:block text-[11px] text-honey-700 font-semibold truncate"
                      x-text="lang === 'ar' ? @js($subtitleAr) : @js($subtitleEn)">{{ app()->getLocale() === 'en' ? $subtitleEn : $subtitleAr }}</span>
            </span>
        </a>

        <nav class="hidden md:flex items-center gap-3 lg:gap-6 text-[13px] lg:text-sm whitespace-nowrap shrink-0">
            @foreach ($navLinks as $link)
                <a href="{{ $link['url'] }}" class="nav-link {{ $link['active'] ? 'is-active' : '' }} {{ ! empty($link['ai']) ? 'nav-ai' : '' }} {{ ! empty($link['wide']) ? 'max-lg:hidden' : '' }}"
                   x-text="lang === 'ar' ? @js($link['ar']) : @js($link['en'])">{{ app()->getLocale() === 'en' ? $link['en'] : $link['ar'] }}</a>
            @endforeach
        </nav>

        <div class="flex items-center gap-2 sm:gap-3">
            {{-- السلة في الهيدر للشاشات الكبيرة فقط (على الموبايل والتابلت تكون في الشريط السفلي) --}}
            <button type="button"
                    @click="$store.cart.open()"
                    class="hidden md:inline-flex relative items-center gap-1.5 bg-white/70 hover:bg-honey-100 text-honey-900 px-3 lg:px-3.5 py-2 rounded-full text-sm font-bold border border-honey-300 shadow-sm transition cursor-pointer"
                    :aria-label="lang === 'ar' ? 'السلة' : 'Cart'">
                <span>🛒</span>
                <span class="hidden lg:inline" x-text="lang === 'ar' ? 'السلة' : 'Cart'">{{ app()->getLocale() === 'en' ? 'Cart' : 'السلة' }}</span>
                <span x-show="$store.cart.count > 0"
                      x-cloak
                      x-text="$store.cart.count"
                      x-effect="$store.cart.count; $el.classList.remove('badge-pop'); void $el.offsetWidth; $el.classList.add('badge-pop')"
                      class="bg-red-600 text-white text-[10px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center"></span>
            </button>

            @include('partials.auth-header-actions')
        </div>
    </div>
</header>

@include('partials.business-bar')
