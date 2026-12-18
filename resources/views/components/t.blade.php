{{--
    نص ثنائي اللغة يتبدّل مع زر اللغة (Alpine: lang).
    مثال: <x-t :ar="$nameAr" :en="$nameEn" as="h3" class="..." />
    النص يُطبع من السيرفر باللغة المحفوظة، فيظهر صحيحاً حتى قبل تحميل JavaScript.
--}}
@props(['ar', 'en' => null, 'as' => 'span'])
@php $enText = (string) ($en ?: $ar); @endphp
<{{ $as }} {{ $attributes }} x-text="lang === 'ar' ? {{ \Illuminate\Support\Js::from((string) $ar) }} : {{ \Illuminate\Support\Js::from($enText) }}">{{ app()->getLocale() === 'en' ? $enText : $ar }}</{{ $as }}>
