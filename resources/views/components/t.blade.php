{{--
    نص ثنائي اللغة يتبدّل مع زر اللغة (Alpine: lang).
    مثال: <x-t :ar="$nameAr" :en="$nameEn" as="h3" class="..." />
    النص العربي يُطبع من السيرفر مباشرة، فيظهر حتى قبل تحميل JavaScript.
--}}
@props(['ar', 'en' => null, 'as' => 'span'])
<{{ $as }} {{ $attributes }} x-text="lang === 'ar' ? {{ \Illuminate\Support\Js::from((string) $ar) }} : {{ \Illuminate\Support\Js::from((string) ($en ?: $ar)) }}">{{ $ar }}</{{ $as }}>
