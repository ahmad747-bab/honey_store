{{--
    سطر السعر التجاري تحت سعر العبوة: السعر الأساسي مشطوباً + شارة "سعرك التجاري · حسم N%".
    يظهر فقط عندما يكون سعر المستخدم أقل من السعر الأساسي (حساب تجاري معتمد).
    المتغيرات: $variant (price, basePrice)، $center (اختياري: توسيط السطر).
--}}
@php
    $base = (float) ($variant['basePrice'] ?? 0);
    $price = (float) ($variant['price'] ?? 0);
@endphp
@if ($base > 0 && $price < $base)
    @php $off = (int) round(100 * (1 - $price / $base)); @endphp
    <span class="flex flex-wrap items-center gap-1.5 mt-0.5 {{ ! empty($center) ? 'justify-center' : '' }}" data-trade-price>
        <s class="trade-old text-[11px]" x-text="formatPrice({{ $base }})">{{ number_format($base) }}</s>
        <span class="trade-tag"
              x-text="lang === 'ar' ? 'سعرك التجاري · حسم {{ $off }}%' : 'Your trade price · {{ $off }}% off'">{{ app()->getLocale() === 'en' ? "Your trade price · {$off}% off" : "سعرك التجاري · حسم {$off}%" }}</span>
    </span>
@endif
