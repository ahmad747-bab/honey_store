{{--
    تتبّع حيّ داخل «طلباتي». $token رمز تتبّع الطلب، $status حالته المطبوعة بالصفحة، $now النص الحالي بلا JavaScript.
    الخريطة تظهر وحدها عندما يتوجه المندوب لهذا الزبون.
--}}
<div class="trk" data-track="{{ route('track.live', $token, false) }}" data-status="{{ $status }}" data-reload>
    <div class="trk-frame">
        <div class="trk-canvas" data-map></div>
        <p class="trk-chip" data-if="age" hidden><i></i><span data-t="age"></span></p>
    </div>
    <div class="trk-line" aria-live="polite">
        <p class="trk-eta" data-if="eta" hidden><b data-t="minutes"></b><span data-t="unit"></span></p>
        <span class="text-2xl leading-none" data-if="icon">{{ $now[0] }}</span>
        <div class="trk-words">
            <p class="font-extrabold text-honey-950" data-t="title">{{ app()->getLocale() === 'en' ? $now[2] : $now[1] }}</p>
            <p class="text-xs text-honey-800/80 mt-0.5" data-t="text">{{ app()->getLocale() === 'en' ? $now[4] : $now[3] }}</p>
        </div>
        <span class="trk-tools" data-if="courier" hidden>
            <a class="trk-round" data-call href="#" :aria-label="lang === 'ar' ? 'اتصل بالمندوب' : 'Call the courier'"><x-admin.icon name="phone" :size="20" /></a>
            <a class="trk-round" data-wa href="#" target="_blank" rel="noopener" :aria-label="lang === 'ar' ? 'راسل المندوب واتساب' : 'WhatsApp the courier'"><x-admin.icon name="chat" :size="20" /></a>
        </span>
    </div>
</div>
