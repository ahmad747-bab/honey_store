{{--
    نموذج عنوان (إضافة / تعديل).
    متغيرات: $action, $method, $formId, $address (أو null), $isFirst
--}}
@php
    $isOld = old('form_id') === $formId;
    // حقول النموذج ← مفاتيح العنوان القادم من AccountService
    $keys = ['label' => 'label', 'city' => 'city', 'street_address' => 'street'];
    $val = fn ($field, $default = '') => $isOld ? old($field, $default) : ($address[$keys[$field]] ?? $default);
@endphp
<form method="POST" action="{{ $action }}" class="space-y-4" novalidate
      x-data="{ label: @js($val('label', $address ? '' : 'المنزل')) }">
    @csrf
    @if ($method !== 'POST')
        @method($method)
    @endif
    <input type="hidden" name="form_id" value="{{ $formId }}">

    <div>
        <label class="field-label" for="label-{{ $formId }}"><x-t ar="اسم العنوان" en="Address name" /> <span class="text-red-600">*</span></label>
        <div class="flex flex-wrap gap-2 mb-2">
            @foreach ([['المنزل', 'Home', '🏡'], ['العمل', 'Work', '🏢'], ['بيت الأهل', 'Family', '👨‍👩‍👧']] as [$ar, $en, $icon])
                <button type="button" @click="label = @js($ar)"
                        :class="label === @js($ar) ? 'bg-honey-400 text-honey-950 border-honey-400' : 'bg-white text-honey-800 border-honey-200 hover:border-honey-400'"
                        class="rounded-full border px-3 py-1 text-xs font-bold transition">
                    {{ $icon }} <x-t :ar="$ar" :en="$en" />
                </button>
            @endforeach
        </div>
        <input id="label-{{ $formId }}" name="label" type="text" maxlength="50" required x-model="label" class="field-input">
    </div>

    <div>
        <label class="field-label" for="city-{{ $formId }}"><x-t ar="المدينة / المحافظة" en="City / Governorate" /> <span class="text-red-600">*</span></label>
        <input id="city-{{ $formId }}" name="city" type="text" maxlength="100" required list="city-options"
               value="{{ $val('city') }}" :placeholder="lang === 'ar' ? 'مثال: دمشق' : 'e.g. Damascus'" class="field-input">
    </div>

    <div>
        <label class="field-label" for="street-{{ $formId }}"><x-t ar="العنوان بالتفصيل" en="Full address" /> <span class="text-red-600">*</span></label>
        <textarea id="street-{{ $formId }}" name="street_address" rows="3" maxlength="500" required
                  :placeholder="lang === 'ar' ? 'المنطقة، الشارع، البناء، الطابق، علامة مميزة…' : 'Area, street, building, floor, landmark…'"
                  class="field-input resize-y">{{ $val('street_address') }}</textarea>
    </div>

    @if ($isFirst)
        <input type="hidden" name="is_default" value="1">
    @elseif (! ($address['isDefault'] ?? false))
        <label class="inline-flex items-center gap-2 text-sm font-medium text-amber-900 cursor-pointer select-none">
            <input type="checkbox" name="is_default" value="1" @checked($isOld ? old('is_default') : false)
                   class="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500">
            <x-t ar="اجعله عنواني الافتراضي" en="Make this my default address" />
        </label>
    @endif

    <div class="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" @click="editing = null" class="rounded-xl px-5 py-2.5 text-sm font-bold text-honey-800 hover:bg-honey-50 transition">
            <x-t ar="إلغاء" en="Cancel" />
        </button>
        <button type="submit" class="btn-honey !rounded-xl"><x-t ar="حفظ العنوان" en="Save address" /></button>
    </div>
</form>
