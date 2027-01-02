{{--
    قالب مشترك للصفحات التعريفية (من نحن، الرؤية، الرسالة، الأهداف، لماذا نحن) ولسياسات المتجر (الخصوصية، الشروط، الإرجاع).
    الأقسام المطلوبة: title (العنوان)، icon (إيموجي)، content (المحتوى).
--}}
@php
    $locale = app()->getLocale();
    $isAr = $locale === 'ar';
    $policies = [
        ['url' => route('privacy'), 'path' => 'privacy', 'icon' => '🔒', 'ar' => 'الخصوصية', 'en' => 'Privacy'],
        ['url' => route('terms'), 'path' => 'terms', 'icon' => '📜', 'ar' => 'الشروط', 'en' => 'Terms'],
        ['url' => route('returns'), 'path' => 'returns', 'icon' => '↩️', 'ar' => 'الإرجاع', 'en' => 'Returns'],
    ];
    $isPolicy = request()->is(array_column($policies, 'path'));
    $infoPages = $isPolicy ? $policies : [
        ['url' => url('/about'), 'path' => 'about', 'icon' => '🏛️', 'ar' => 'من نحن', 'en' => 'About'],
        ['url' => url('/vision'), 'path' => 'vision', 'icon' => '👁️', 'ar' => 'رؤيتنا', 'en' => 'Vision'],
        ['url' => url('/mission'), 'path' => 'mission', 'icon' => '🌸', 'ar' => 'رسالتنا', 'en' => 'Mission'],
        ['url' => url('/goals'), 'path' => 'goals', 'icon' => '🎯', 'ar' => 'أهدافنا', 'en' => 'Goals'],
        ['url' => url('/why'), 'path' => 'why', 'icon' => '⭐', 'ar' => 'لماذا نحن', 'en' => 'Why Us'],
    ];
@endphp
<!DOCTYPE html>
<html lang="{{ $locale }}"
      dir="{{ $isAr ? 'rtl' : 'ltr' }}"
      data-server-lang
      x-data="{ lang: '{{ $locale }}' }"
      :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title') | {{ $isAr ? 'عسل إسراء الملكي' : 'Esraa Royal Honey' }}</title>
    @include('partials.head-assets')
    <style>
        .info-content { font-size: 1.075rem; line-height: 2.1; color: #44403c; }
        .info-content p + p { margin-top: 1rem; }
        .info-content h3 { font-family: 'El Messiri', 'Cairo', sans-serif; font-size: 1.4rem; font-weight: 700; color: #86400e; margin-top: 1.5rem; margin-bottom: .35rem; }
        .info-content h3:first-child { margin-top: 0; }
        .info-content ul { display: grid; gap: .75rem; }
        .info-content li {
            position: relative; padding: .85rem 1rem; padding-inline-start: 3.25rem;
            background: linear-gradient(135deg, #fff8ec, #ffffff);
            border: 1px solid rgba(242, 165, 22, .22); border-radius: 1rem; line-height: 1.9;
            transition: transform .35s var(--ease-out), border-color .35s ease, box-shadow .35s ease;
        }
        .info-content li:hover { transform: translateX(-4px); border-color: rgba(242, 165, 22, .55); box-shadow: 0 10px 22px -16px rgba(180, 95, 6, .6); }
        [dir="ltr"] .info-content li:hover { transform: translateX(4px); }
        .info-content li::before {
            content: ''; position: absolute; inset-inline-start: 1rem; top: 1.1rem; width: 1.35rem; height: 1.5rem;
            clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
            background: linear-gradient(145deg, #ffd361, #f2a516 60%, #cf7206);
        }
        .info-content .lead { font-weight: 700; color: #86400e; font-size: 1.15rem; margin-bottom: 1rem; }
    </style>
    @include('partials.site-css')
</head>
<body class="text-gray-800">

    @include('partials.site-header')

    <main class="max-w-4xl mx-auto px-4 py-8 sm:py-10 space-y-12 pb-16">

        <section class="honey-banner drip rounded-[2rem] shadow-2xl px-5 py-10 sm:py-12 text-center text-white mb-14" style="--drip: #2b1405" data-no-reveal>
            <div class="absolute inset-0 overflow-hidden rounded-[2rem]">@include('partials.bees')</div>
            <div class="relative z-[2] space-y-3">
                <span class="hex-badge mx-auto float-slow">@yield('icon')</span>
                <h1 class="font-display text-3xl sm:text-5xl font-bold honey-text">@yield('title')</h1>
            </div>
        </section>

        <article class="card-honey info-content p-6 sm:p-10">
            @yield('content')
        </article>

        <!-- التنقل بين الصفحات التعريفية -->
        <nav class="flex flex-wrap justify-center gap-2" aria-label="{{ $isPolicy ? ($isAr ? 'سياسات المتجر' : 'Store policies') : ($isAr ? 'تعرّف علينا' : 'About us') }}">
            @foreach ($infoPages as $page)
                @php $active = request()->is($page['path']); @endphp
                <a href="{{ $page['url'] }}"
                   class="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold border transition
                          {{ $active ? 'bg-gradient-to-br from-honey-300 to-honey-500 text-honey-950 border-honey-400 shadow-md' : 'bg-white/80 text-honey-800 border-honey-200 hover:border-honey-400 hover:-translate-y-0.5' }}">
                    <span>{{ $page['icon'] }}</span>
                    <span>{{ $isAr ? $page['ar'] : $page['en'] }}</span>
                </a>
            @endforeach
        </nav>

        <div class="text-center">
            <a href="{{ url('/') }}" class="btn-honey">{{ $isAr ? 'العودة للرئيسية ↩' : 'Back to Home ↩' }}</a>
        </div>
    </main>

    @include('partials.site-footer')
    @include('partials.bottom-nav')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')
</body>
</html>
