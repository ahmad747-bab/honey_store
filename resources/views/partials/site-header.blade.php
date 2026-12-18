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
        ['url' => url('/about'), 'active' => request()->is('about', 'vision', 'mission', 'goals', 'why'), 'ar' => 'من نحن', 'en' => 'About'],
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
            <span class="min-w-0">
                <span class="royal-brand-title block font-display text-[15px] sm:text-xl font-bold honey-text-dark leading-tight whitespace-nowrap"
                      x-text="lang === 'ar' ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'">عسل إسراء الملكي</span>
                <span class="hidden sm:block text-[11px] text-honey-700 font-semibold truncate"
                      x-text="lang === 'ar' ? @js($subtitleAr) : @js($subtitleEn)">{{ $subtitleAr }}</span>
            </span>
        </a>

        <nav class="hidden lg:flex items-center gap-6 text-sm">
            @foreach ($navLinks as $link)
                <a href="{{ $link['url'] }}" class="nav-link {{ $link['active'] ? 'is-active' : '' }}"
                   x-text="lang === 'ar' ? @js($link['ar']) : @js($link['en'])">{{ $link['ar'] }}</a>
            @endforeach
        </nav>

        @include('partials.auth-header-actions')
    </div>
</header>
