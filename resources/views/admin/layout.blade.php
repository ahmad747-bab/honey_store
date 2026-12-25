{{--
    قالب لوحة الإدارة: قائمة جانبية بعدّادات + رأس الصفحة.
    الأقسام: title، subtitle (اختياري)، tools (أزرار الرأس، اختياري)، content.
    القسم الذي لم يُبنَ مساره بعد يظهر "قريبًا" ويتفعّل وحده عند إضافة المسار.
--}}
@inject('board', 'App\Services\Admin\AdminBoard')
@php
    $waiting = $board->counts();
    $sections = [
        ['home', 'admin.home', 'الرئيسية', null],
        ['orders', 'admin.orders', 'الطلبات', 'orders'],
        ['products', 'admin.products', 'المنتجات', 'products'],
        ['offers', 'admin.offers', 'العروض', null],
        ['business', 'admin.business', 'التجار والصيادلة', 'business'],
        ['suppliers', 'admin.suppliers', 'الموردين', 'suppliers'],
        ['couriers', 'admin.couriers', 'المندوبين', 'couriers'],
        ['messages', 'admin.messages', 'الرسايل', 'messages'],
    ];
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex">
    <title>@yield('title') | لوحة إدارة عسل إسراء الملكي</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
    <link rel="icon" type="image/png" sizes="192x192" href="{{ asset('favicon-192.png') }}">
    <meta name="theme-color" content="#331606">
    @include('partials.fonts')
    <link rel="stylesheet" href="{{ asset('css/admin.css') }}?v={{ filemtime(public_path('css/admin.css')) }}">
    {{-- قبل Alpine: يحفظ نسخة الصفحة كما أرسلها السيرفر ليقارن بها عند التحديث --}}
    <script defer src="{{ asset('js/admin.js') }}?v={{ filemtime(public_path('js/admin.js')) }}"></script>
    <script defer src="{{ asset('vendor/alpine-3.14.1.min.js') }}"></script>
    @stack('head')
</head>
{{-- data-live = جزء يتحدّث وحده بدون إعادة تحميل الصفحة (public/js/admin.js) --}}
<body x-data="{ menu: false }" @keydown.escape="menu = false" @admin:swapped.window="menu = false"
      data-page="{{ Route::currentRouteName() }}" data-stamp="{{ $liveStamp ?? '' }}" data-newest="{{ $newestOrder ?? 0 }}" data-live-url="{{ route('admin.live') }}">
<div class="shell">
    <aside class="side" :class="menu && 'is-open'">
        <div class="side-top">
            <a href="{{ route('admin.home') }}" class="brand">
                <img src="{{ asset('images/logo.jpg') }}" alt="" width="52" height="52">
                <span><b>عسل إسراء الملكي</b><small>لوحة الإدارة</small></span>
            </a>
            <button type="button" class="menu-btn" @click="menu = ! menu" :aria-expanded="menu" aria-controls="admin-nav" aria-label="القائمة"><x-admin.icon name="menu" :size="26" /></button>
        </div>
        <div class="side-body" id="admin-nav">
            <nav aria-label="أقسام الإدارة" data-live="nav">
                @foreach ($sections as [$icon, $route, $label, $count])
                    @if (Route::has($route))
                        @php $active = request()->routeIs($route, $route . '.*'); @endphp
                        <a href="{{ route($route) }}" class="nav {{ $active ? 'on' : '' }}" @if ($active) aria-current="page" @endif>
                            <x-admin.icon :name="$icon" /><span>{{ $label }}</span>
                            @if ($count && $waiting[$count])<b class="count" data-count="{{ $count }}">{{ $waiting[$count] }}</b>@endif
                        </a>
                    @else
                        <span class="nav soon"><x-admin.icon :name="$icon" /><span>{{ $label }}</span><small>قريبًا</small></span>
                    @endif
                @endforeach
            </nav>
            <div class="side-end">
                <div class="who">{{ Auth::user()->full_name }}</div>
                <a href="{{ url('/') }}" class="nav"><x-admin.icon name="store" /><span>رجوع للموقع</span></a>
                <form action="{{ route('auth.logout') }}" method="POST">@csrf<button type="submit" class="nav"><x-admin.icon name="logout" /><span>تسجيل الخروج</span></button></form>
            </div>
        </div>
    </aside>

    <main class="main">
        <header class="page-head">
            <div class="page-title"><h1>@yield('title')</h1>@hasSection('subtitle')<p>@yield('subtitle')</p>@endif</div>
            @yield('tools')
            <button type="button" class="bell" id="bell" aria-pressed="true" title="رنّة الطلب الجديد"><x-admin.icon name="bell" /><span id="bell-text">الرنّة شغّالة</span></button>
        </header>
        <div data-live="notes" class="notes">
        @if (session('done'))<div class="note" role="status"><x-admin.icon name="done" /><span>{{ session('done') }}</span></div>@endif
        @if ($errors->any())<div class="note bad" role="alert"><span>{{ $errors->first() }}</span></div>@endif
        </div>
        @yield('content')
    </main>
</div>
<dialog id="dialog" aria-labelledby="dialog-title"></dialog>
<div id="arrivals" class="arrivals" role="status" aria-live="polite"></div>
@stack('scripts')
</body>
</html>
