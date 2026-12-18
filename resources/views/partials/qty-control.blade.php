{{--
    سطر عبوة واحدة: السعر/الحالة + أزرار الكمية.
    المتغيرات: $variant (مصفوفة من StoreController)، $compact (بطاقات منتجات الخلية الصغيرة).
--}}
@php
    $compact = $compact ?? false;
    $id = $variant['id'];
@endphp

@if ($variant['status'] === 'available')
    <div class="flex items-center gap-1.5 {{ $compact ? '' : 'bg-honey-50 p-1.5 rounded-full border border-honey-200' }}">
        <button type="button" @click="dec({{ $id }})"
                class="w-8 h-8 rounded-full bg-white text-honey-900 border border-honey-200 font-bold hover:bg-honey-100 active:scale-90 transition flex items-center justify-center cursor-pointer"
                :aria-label="lang === 'ar' ? 'إنقاص' : 'Decrease'">−</button>
        <span class="w-7 text-center font-bold text-sm text-honey-900" x-text="q({{ $id }})">0</span>
        <button type="button" @click="inc({{ $id }})"
                class="w-8 h-8 rounded-full bg-gradient-to-br from-honey-400 to-honey-600 text-white font-bold shadow hover:shadow-md active:scale-90 transition flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                :disabled="q({{ $id }}) + ($store.cart.items.find(i => i.variantId === {{ $id }})?.qty || 0) >= {{ $variant['stock'] }}"
                :aria-label="lang === 'ar' ? 'زيادة' : 'Increase'">+</button>
    </div>
@elseif ($variant['status'] === 'out_of_stock')
    <span class="bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-full text-[11px] font-bold"
          x-text="lang === 'ar' ? 'نفدت الكمية' : 'Out of stock'">نفدت الكمية</span>
@else
    <span class="bg-gray-100 text-gray-500 border border-gray-200 px-2.5 py-1 rounded-full text-[11px] font-bold"
          x-text="lang === 'ar' ? 'غير متوفر' : 'Unavailable'">غير متوفر</span>
@endif
