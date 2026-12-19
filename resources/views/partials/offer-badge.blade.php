{{--
    شارة العرض على بطاقة المنتج "من الخارج".
    $offer = ملخص عرض المنتج من الكتالوج (maxPercent, allSizes, sizesAr/En, titleAr/En, daysLeft) أو null.
    $style = 'ribbon' (شريط على زاوية الصورة) | 'line' (سطر تحت اسم المنتج يوضح الأحجام والمدة).
--}}
@if (! empty($offer))
    @php
        $pct = $offer['maxPercent'];
        $label = count($offer['sizesAr']) > 1 && ! $offer['allSizes'] ? ['عرض حتى ' . $pct . '%', 'Up to ' . $pct . '% off'] : ['عرض ' . $pct . '%', $pct . '% off'];
    @endphp

    @if (($style ?? 'ribbon') === 'ribbon')
        <span class="offer-ribbon" data-offer-badge
              x-text="lang === 'ar' ? @js('🔥 ' . $label[0]) : @js('🔥 ' . $label[1])">🔥 {{ app()->getLocale() === 'en' ? $label[1] : $label[0] }}</span>
    @else
        @php
            $sizesAr = $offer['allSizes'] ? 'على كل الأحجام' : 'على ' . implode('، ', $offer['sizesAr']);
            $sizesEn = $offer['allSizes'] ? 'on all sizes' : 'on ' . implode(', ', $offer['sizesEn']);
            $partsAr = array_filter([$offer['titleAr'] ? '🎁 ' . $offer['titleAr'] : '🔥 ' . $label[0], $sizesAr, $offer['endsAr'] ?? null]);
            $partsEn = array_filter([$offer['titleEn'] ? '🎁 ' . $offer['titleEn'] : '🔥 ' . $label[1], $sizesEn, $offer['endsEn'] ?? null]);
        @endphp
        <p class="offer-line" data-offer-line
           x-text="lang === 'ar' ? @js(implode(' · ', $partsAr)) : @js(implode(' · ', $partsEn))">{{ implode(' · ', app()->getLocale() === 'en' ? $partsEn : $partsAr) }}</p>
    @endif
@endif
