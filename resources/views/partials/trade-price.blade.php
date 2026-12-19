{{--
    سطر ملاحظة السعر تحت سعر العبوة، حسب مصدر السعر (priceSource):
    - offer:    السعر الأساسي مشطوباً + شارة "عرض −N%" + "ينتهي خلال X يوم".
    - business: السعر الأساسي مشطوباً + شارة "سعرك التجاري · حسم N%".
    لا شيء للسعر الأساسي. المتغيرات: $variant (price, basePrice, priceSource, offer)، $center (اختياري).
--}}
@php
    $base = (float) ($variant['basePrice'] ?? 0);
    $price = (float) ($variant['price'] ?? 0);
    $source = $variant['priceSource'] ?? ($price < $base ? 'business' : 'base');
    $offer = $variant['offer'] ?? null;
@endphp
@if ($base > 0 && $price < $base)
    @php $off = (int) round(100 * (1 - $price / $base)); @endphp
    <span class="flex flex-wrap items-center gap-1.5 mt-0.5 {{ ! empty($center) ? 'justify-center' : '' }}"
          @if ($source === 'offer') data-offer-price @else data-trade-price @endif>
        <s class="trade-old text-[11px]" x-text="formatPrice({{ $base }})">{{ number_format($base) }}</s>
        @if ($source === 'offer' && $offer)
            <span class="offer-tag"
                  x-text="lang === 'ar' ? 'عرض · حسم {{ $off }}%' : 'Offer · {{ $off }}% off'">{{ app()->getLocale() === 'en' ? "Offer · {$off}% off" : "عرض · حسم {$off}%" }}</span>
            @if (! empty($offer['endsAr']))
                <span class="offer-ends" x-text="lang === 'ar' ? @js($offer['endsAr']) : @js($offer['endsEn'])">{{ app()->getLocale() === 'en' ? $offer['endsEn'] : $offer['endsAr'] }}</span>
            @endif
        @else
            <span class="trade-tag"
                  x-text="lang === 'ar' ? 'سعرك التجاري · حسم {{ $off }}%' : 'Your trade price · {{ $off }}% off'">{{ app()->getLocale() === 'en' ? "Your trade price · {$off}% off" : "سعرك التجاري · حسم {$off}%" }}</span>
        @endif
    </span>
@endif
