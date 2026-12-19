{{--
    حقول العنوان الموحّدة + زر "استخدم موقعي الحالي" (GPS) + تحديد الموقع على الخريطة (OpenStreetMap عبر Leaflet، بدون مفتاح).

    متغيرات:
      $prefix  بادئة أسماء الحقول في النماذج العادية ('' أو 'address_'). null = بدون name (وضع السلة)
      $values  القيم الابتدائية: city_code, area, street_address, details, latitude, longitude
      $sync    (اختياري) تعبير Alpine لكائن يُنسخ إليه العنوان أولاً بأول (مثال: '$store.cart.newAddress')
      $idp     بادئة فريدة لمعرّفات الحقول في الصفحة
      $optional (اختياري) نص "اختياري" بجانب العنوان
--}}
@php
    $prefix = $prefix ?? '';
    $values = $values ?? [];
    $idp = $idp ?? 'addr';
    $named = empty($sync);
    $n = fn ($f) => $named ? 'name=' . $prefix . $f : '';
    $cities = config('store.cities');
    $init = [
        'city_code' => (string) ($values['city_code'] ?? ''),
        'area'      => (string) ($values['area'] ?? ''),
        'street'    => (string) ($values['street_address'] ?? ''),
        'details'   => (string) ($values['details'] ?? ''),
        'lat'       => isset($values['latitude']) && $values['latitude'] !== '' && $values['latitude'] !== null ? (float) $values['latitude'] : null,
        'lng'       => isset($values['longitude']) && $values['longitude'] !== '' && $values['longitude'] !== null ? (float) $values['longitude'] : null,
    ];
@endphp
<div x-data="addressPicker(@js($init))"
     @if (! empty($sync)) x-effect="Object.assign({{ $sync }}, { city_code, area, street_address: street, details, latitude: lat, longitude: lng })" @endif
     class="space-y-3">

    {{-- بكبسة واحدة: GPS الجهاز يعبّي المحافظة والمنطقة والشارع ويثبّت الدبوس --}}
    <div class="space-y-2">
        <button type="button" @click="useMyLocation()" :disabled="gps === 'locating'"
                class="gps-btn" :class="gps === 'locating' ? 'is-locating' : ''" data-gps-button>
            <span class="gps-btn-icon" aria-hidden="true">📍</span>
            <span class="min-w-0">
                <span class="block font-extrabold text-sm"
                      x-text="gps === 'locating' ? (lang === 'ar' ? 'جارٍ تحديد موقعك…' : 'Finding your location…') : (lang === 'ar' ? 'استخدم موقعي الحالي' : 'Use my current location')">{{ app()->getLocale() === 'en' ? 'Use my current location' : 'استخدم موقعي الحالي' }}</span>
                <span class="block text-[11.5px] font-semibold text-honey-800/80"
                      x-text="lang === 'ar' ? 'نعبّي العنوان تلقائياً من GPS جهازك — أو اختر واكتب بيدك بالأسفل' : 'We fill the address from your device GPS — or choose and type it below'">{{ app()->getLocale() === 'en' ? 'We fill the address from your device GPS — or choose and type it below' : 'نعبّي العنوان تلقائياً من GPS جهازك — أو اختر واكتب بيدك بالأسفل' }}</span>
            </span>
        </button>
        <p x-show="gpsMessage" x-cloak class="gps-note" :class="gps === 'ok' ? 'gps-note--ok' : 'gps-note--warn'" x-text="gpsMessage" data-gps-note></p>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
            <label class="field-label" for="{{ $idp }}-city"><x-t ar="المحافظة" en="Governorate" /> <span class="text-red-600">*</span></label>
            <select id="{{ $idp }}-city" {{ $n('city_code') }} x-model="city_code" @change="cityChanged()" class="field-input">
                <option value="" x-text="lang === 'ar' ? 'اختر المحافظة…' : 'Choose governorate…'">اختر المحافظة…</option>
                @foreach ($cities as $code => $city)
                    <option value="{{ $code }}" x-text="lang === 'ar' ? @js($city['ar']) : @js($city['en'])">{{ $city['ar'] }}</option>
                @endforeach
            </select>
        </div>
        <div>
            <label class="field-label" for="{{ $idp }}-area"><x-t ar="المنطقة / الحي" en="Area / Neighbourhood" /> <span class="text-red-600">*</span></label>
            <input id="{{ $idp }}-area" {{ $n('area') }} type="text" maxlength="160" x-model="area" @input="touched.area = true"
                   :placeholder="lang === 'ar' ? 'مثال: المزة' : 'e.g. Mezzeh'" class="field-input">
        </div>
    </div>

    <div>
        <label class="field-label" for="{{ $idp }}-street"><x-t ar="الشارع والعنوان" en="Street & address" /> <span class="text-red-600">*</span></label>
        <input id="{{ $idp }}-street" {{ $n('street_address') }} type="text" maxlength="500" x-model="street" @input="touched.street = true"
               :placeholder="lang === 'ar' ? 'مثال: شارع الجلاء، بناء 12' : 'e.g. Al-Jalaa St., building 12'" class="field-input">
    </div>

    <div>
        <label class="field-label" for="{{ $idp }}-details">
            <x-t ar="تفاصيل تساعد المندوب" en="Details for the courier" />
            <span class="text-xs font-semibold text-honey-600"><x-t ar="(اختياري)" en="(optional)" /></span>
        </label>
        <input id="{{ $idp }}-details" {{ $n('details') }} type="text" maxlength="500" x-model="details"
               :placeholder="lang === 'ar' ? 'الطابق، الشقة، أقرب معلم (مثال: مقابل صيدلية الشفاء)' : 'Floor, flat, nearest landmark'" class="field-input">
    </div>

    @if ($named)
        <input type="hidden" {{ $n('latitude') }} :value="lat ?? ''">
        <input type="hidden" {{ $n('longitude') }} :value="lng ?? ''">
    @endif

    {{-- الخريطة: اختيارية، تُحمَّل فقط عند فتحها --}}
    <div class="rounded-2xl border border-honey-200 bg-honey-50/50 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
            <div class="text-sm font-bold text-honey-900 flex items-center gap-2">
                <span>🗺️</span>
                <span x-show="lat === null" x-text="lang === 'ar' ? 'حدّد موقعك على الخريطة (اختياري — يسهّل التوصيل)' : 'Pin your location on the map (optional — helps delivery)'"></span>
                <span x-show="lat !== null" x-cloak class="text-emerald-700" x-text="lang === 'ar' ? '✓ تم تحديد موقعك على الخريطة' : '✓ Location pinned on the map'"></span>
            </div>
            <div class="flex gap-1.5">
                <button type="button" x-show="!open" @click="openMap()" class="map-btn"
                        x-text="lat === null ? (lang === 'ar' ? 'فتح الخريطة' : 'Open map') : (lang === 'ar' ? 'تعديل' : 'Edit')"></button>
                <button type="button" x-show="lat !== null" x-cloak @click="clearPin()" class="map-btn map-btn-ghost"
                        x-text="lang === 'ar' ? 'إزالة' : 'Remove'"></button>
            </div>
        </div>

        <div x-show="open" x-cloak x-transition.opacity class="border-t border-honey-200">
            <div class="relative">
                <div x-ref="map" class="address-map"></div>
                <div x-show="loading" class="absolute inset-0 grid place-items-center bg-white/70 text-sm font-bold text-honey-800"
                     x-text="lang === 'ar' ? 'جارٍ تحميل الخريطة…' : 'Loading map…'"></div>
                <button type="button" @click="locateMe()" class="map-locate" :title="lang === 'ar' ? 'موقعي الحالي' : 'My location'">
                    <span>📍</span><span x-text="lang === 'ar' ? 'موقعي الحالي' : 'My location'"></span>
                </button>
            </div>
            <p class="px-3 py-2 text-xs text-honey-800/80" x-show="!message" x-text="lang === 'ar' ? 'اضغط على الخريطة أو اسحب الدبوس إلى باب البيت بالضبط.' : 'Tap the map or drag the pin to your exact door.'"></p>
            <p class="px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50" x-show="message" x-cloak x-text="message"></p>
        </div>
    </div>
</div>
