{{-- ملفات زر التنبيهات. مع $manifest (رابط app.webmanifest) تنضاف الصفحة للشاشة الرئيسية كتطبيق: شرط الآيفون ليعطي تنبيهات --}}
@once
<link rel="stylesheet" href="{{ asset('css/notify.css') }}?v={{ filemtime(public_path('css/notify.css')) }}">
<script defer src="{{ asset('js/notify.js') }}?v={{ filemtime(public_path('js/notify.js')) }}"></script>
@isset($manifest)
<link rel="manifest" href="{{ $manifest }}" crossorigin="use-credentials">
<link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="{{ $appName }}">
@endisset
@endonce
