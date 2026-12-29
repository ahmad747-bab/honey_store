{{--
    قالب صفحات التحقق واستعادة كلمة المرور: بطاقة واحدة في منتصف الصفحة.
    الأقسام: title_ar, title_en, icon, heading (عنوان البطاقة)، content.
--}}
@php $locale = app()->getLocale(); @endphp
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
<body class="min-h-screen flex flex-col text-amber-950">

    @include('partials.site-header', ['subtitleAr' => 'بوابة الدخول والعضويات', 'subtitleEn' => 'Access & Membership Portal'])

    <main class="flex-1 w-full px-4 py-10 sm:py-14 grid place-items-center">
        <div class="w-full max-w-md" data-no-reveal>
            <div class="relative bg-white/95 backdrop-blur rounded-[2rem] border border-honey-200 shadow-2xl shadow-honey-900/10 overflow-hidden">
                <div class="honey-banner px-6 pt-8 pb-10 text-center text-white relative">
                    <div class="absolute inset-0 overflow-hidden">@include('partials.bees')</div>
                    <div class="relative z-[2] space-y-3">
                        <span class="hex-badge mx-auto float-slow">@yield('icon')</span>
                        <h1 class="font-display text-2xl sm:text-3xl font-bold honey-text">@yield('heading')</h1>
                    </div>
                </div>

                <div class="px-6 sm:px-8 py-7 -mt-4 relative bg-white rounded-t-[1.75rem] space-y-5">
                    <div class="space-y-3">@include('partials.flash')</div>
                    @yield('content')
                </div>
            </div>
        </div>
    </main>

    @include('partials.site-footer')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
    @stack('scripts')
</body>
</html>
