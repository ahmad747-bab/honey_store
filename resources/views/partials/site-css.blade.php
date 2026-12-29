{{-- كلاسات Tailwind جاهزة (resources/css/build.mjs). آخر سطر في <head>: ترتيبها بعد أنماط الصفحة هو ما يجعل الكلاس يغلب --}}
<link rel="stylesheet" href="{{ asset('css/site.css') }}?v={{ filemtime(public_path('css/site.css')) }}">
