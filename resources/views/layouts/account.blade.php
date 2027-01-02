{{--
    قالب صفحات "حسابي": معلوماتي / عناويني / طلباتي.
    الأقسام: title_ar, title_en (عنوان التبويب)، content.
--}}
@php
    $locale = app()->getLocale();
    $user = auth()->user();
    $tabs = [
        ['route' => 'account.profile', 'icon' => '👤', 'ar' => 'معلوماتي', 'en' => 'My details'],
        ['route' => 'account.addresses', 'icon' => '📍', 'ar' => 'عناويني', 'en' => 'Addresses'],
        ['route' => 'account.orders', 'icon' => '📦', 'ar' => 'طلباتي', 'en' => 'My orders'],
    ];
@endphp
<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}"
      x-data="{ lang: '{{ $locale }}' }" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <title x-text="(lang === 'ar' ? @js(trim($__env->yieldContent('title_ar'))) : @js(trim($__env->yieldContent('title_en')))) + (lang === 'ar' ? ' | عسل إسراء الملكي' : ' | Esraa Royal Honey')">@yield('title_ar') | عسل إسراء الملكي</title>
    @include('partials.head-assets')
    @include('partials.site-css')
</head>
<body class="text-gray-800 min-h-screen flex flex-col">

    @include('partials.site-header', ['subtitleAr' => 'حسابي', 'subtitleEn' => 'My account'])

    <main class="flex-1 w-full max-w-5xl mx-auto px-4 py-8 sm:py-10 pb-28 md:pb-16 space-y-6">

        <section class="honey-banner drip rounded-[2rem] shadow-2xl px-5 sm:px-8 py-8 sm:py-10 text-white mb-10" style="--drip: #2b1405" data-no-reveal>
            <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
            <div class="relative z-[2] flex flex-wrap items-center gap-4 sm:gap-5">
                <span class="hex-badge float-slow shrink-0">🐝</span>
                <div class="min-w-0">
                    <p class="text-honey-200/90 text-sm font-semibold">
                        <x-t ar="أهلاً بك من جديد،" en="Welcome back," />
                    </p>
                    <h1 class="font-display text-2xl sm:text-4xl font-bold honey-text leading-tight truncate">{{ $user->full_name }}</h1>
                    <p class="mt-1 text-xs sm:text-sm text-honey-100/85 truncate" dir="ltr">{{ $user->email }}</p>
                </div>
            </div>
        </section>

        <nav class="account-tabs" aria-label="{{ $locale === 'ar' ? 'أقسام الحساب' : 'Account sections' }}" data-no-reveal>
            @foreach ($tabs as $tab)
                <a href="{{ route($tab['route']) }}"
                   class="account-tab {{ request()->routeIs($tab['route']) ? 'is-active' : '' }}"
                   @if (request()->routeIs($tab['route'])) aria-current="page" @endif>
                    <span>{{ $tab['icon'] }}</span>
                    <x-t :ar="$tab['ar']" :en="$tab['en']" />
                </a>
            @endforeach
        </nav>

        <div class="space-y-3" data-no-reveal>
            @include('partials.flash', ['errorBag' => $errorBag ?? 'default'])
        </div>

        @yield('content')
    </main>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
    @stack('scripts')
</body>
</html>
