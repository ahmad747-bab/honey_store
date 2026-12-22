{{--
    لوحة الموسم: "عروض آخر السنة" أو أي عنوان مشترك، بحافة عسل عم تنقّط وختم الشمع.
    $season = المنتجات (StoreController@offerSections). بلا عنوان: "عرض مميّز" لأعلى خصم.
--}}
@php
    $lead = $season->first();
    $titleAr = $lead['offer']['titleAr'];
    $titleEn = $lead['offer']['titleEn'];
    $percents = $season->pluck('offer.maxPercent')->unique();
    $top = (int) $percents->max();
    $upTo = $percents->count() > 1;
    $first = $season->whereNotNull('endsAt')->sortBy('endsAt')->first();   // أقرب نهاية = عدّاد اللوحة
    $icon = $seasonIcon ?? '✨';
@endphp
<section id="season" class="se {{ $season->count() === 1 ? 'is-single' : '' }}" data-no-reveal data-offer-hero="{{ $lead['slug'] }}">
    <span class="se-honey" aria-hidden="true"></span>
    @foreach ([[9, 0, 5.2], [31, -2.1, 6.4], [62, -4, 5.8], [88, -1.2, 7]] as [$x, $delay, $time])
        <span class="se-drop" aria-hidden="true" style="left: {{ $x }}%; animation-delay: {{ $delay }}s; animation-duration: {{ $time }}s"></span>
    @endforeach
    {{-- ندف ثلج على شكل خلايا عسل --}}
    <span class="se-flakes" aria-hidden="true">
        @foreach ([[5, 26, 17, 0], [17, 16, 13, -6], [29, 22, 19, -11], [43, 14, 14, -3], [57, 24, 18, -14], [71, 16, 15, -8], [83, 28, 20, -4], [94, 18, 14, -10]] as [$x, $size, $time, $delay])
            <svg viewBox="-20 -20 40 40" style="left: {{ $x }}%; width: {{ $size }}px; animation-duration: {{ $time }}s; animation-delay: {{ $delay }}s"><path d="M0-7 6-3.500v7L0 7-6 3.500v-7zM0-7V-18M6-3.500 15.600-9M6 3.500 15.600 9M0 7V18M-6 3.500-15.600 9M-6-3.500-15.600-9M-3.500-15.500 0-12l3.500-3.500M-3.500 15.500 0 12l3.500 3.500" /></svg>
        @endforeach
    </span>

    <div class="se-in">
        <header class="se-head">
            <div class="se-seal">
                {{-- ختم الشمع: خلية عسل عم تنقّط، الرقم بيعدّ لفوق، ونحلة بتدور حواليه. بالكبس بيرشّ عسل --}}
                <button type="button" class="of-seal" data-offer-seal x-data="offerSeal({{ (int) $top }})" @click="pop($el)"
                        aria-label="{{ $top }}%">
                    <svg viewBox="0 0 120 160" aria-hidden="true">
                        <defs>
                            <linearGradient id="ofWax" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffdc74" /><stop offset=".5" stop-color="#f29a0c" /><stop offset="1" stop-color="#b9500a" /></linearGradient>
                            <clipPath id="ofHex"><path d="M60 8 106 34v52L60 112 14 86V34z" /></clipPath>
                        </defs>
                        <g fill="#cf6c08">
                            <rect class="of-drip" x="30" y="86" width="11" height="42" rx="5.5" />
                            <rect class="of-drip" x="54" y="98" width="13" height="52" rx="6.5" style="animation-delay: -1.1s" />
                            <rect class="of-drip" x="81" y="86" width="10" height="36" rx="5" style="animation-delay: -2s" />
                        </g>
                        <path d="M60 8 106 34v52L60 112 14 86V34z" fill="url(#ofWax)" stroke="#b9500a" stroke-width="9" stroke-linejoin="round" />
                        <path d="M60 19 96 39.500v41L60 101 24 80.500v-41z" fill="none" stroke="#fff3cf" stroke-width="2" stroke-dasharray="5 5" opacity=".85" />
                        <g clip-path="url(#ofHex)"><rect class="of-shine" x="-50" y="-20" width="26" height="170" fill="#fff" opacity=".45" transform="rotate(20)" /></g>
                    </svg>
                    <span class="of-seal-text">@if ($upTo)<x-t as="i" ar="لحد" en="UP TO" />@endif<b dir="ltr"><span x-text="n">{{ $top }}</span>%</b><x-t as="i" ar="خصم" en="OFF" /></span>
                    <span class="of-orbit" aria-hidden="true"><em>🐝</em></span>
                </button>
            </div>
            <div class="se-copy">
                <x-t as="span" class="se-pill" :ar="$titleAr ? 'عرض الموسم' : 'مختار إلك'" :en="$titleAr ? 'Season offer' : 'Picked for you'" />
                <x-t as="h2" class="se-title font-display" :ar="$icon . ' ' . ($titleAr ?: 'عرض مميّز')" :en="$icon . ' ' . ($titleEn ?: 'Featured offer')" />
                <x-t as="p" class="se-text" ar="النحل فتحلك الخلية لوقت محدود. خود حصتك قبل ما تنقّط آخر نقطة." en="The bees opened the hive for a limited time. Grab your share before the last drop falls." />
            </div>
            <div class="se-time">
                @include('partials.offer-countdown', ['endsAt' => $first['endsAt'] ?? null, 'startsAt' => $first['startsAt'] ?? null, 'size' => 'lg'])
            </div>
        </header>
        <div class="se-items">
            @foreach ($season as $product)
                @include('partials.offer-card', ['product' => $product, 'inSeason' => (bool) $titleAr, 'timer' => $product['endsAt'] !== ($first['endsAt'] ?? null)])
            @endforeach
        </div>
    </div>
</section>

<style>
    .se { position: relative; overflow: hidden; scroll-margin-top: var(--of-stop, 150px); border-radius: 2rem; border: 1px solid #f3cf7a; color: #5b2c0a;
        background: radial-gradient(circle at 12% 30%, #fff 0, transparent 38%), radial-gradient(circle at 88% 85%, #ffe2a0 0, transparent 42%), linear-gradient(160deg, #fffaf0, #ffedc4); box-shadow: 0 30px 60px -34px rgba(160, 85, 6, .75); }
    .se-honey { position: absolute; inset: 0 0 auto; height: 78px; filter: drop-shadow(0 6px 6px rgba(150, 75, 0, .28)); background: repeat-x center top / 260px 76px url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 70'%3E%3ClinearGradient id='g' x2='0' y2='1'%3E%3Cstop stop-color='%23d97a08'/%3E%3Cstop offset='.55' stop-color='%23f5a714'/%3E%3Cstop offset='1' stop-color='%23ffcf52'/%3E%3C/linearGradient%3E%3Cpath fill='url(%23g)' d='M0 0V14C10 14 12 20 12 34V44a9 9 0 0 0 18 0V32C30 20 34 16 44 16C56 16 58 22 58 28a8 8 0 0 0 16 0C74 20 78 15 90 15C102 15 104 24 104 40V56a10 10 0 0 0 20 0V36C124 22 128 15 140 15C150 15 152 20 152 26a7 7 0 0 0 14 0C166 19 170 15 180 15C192 15 194 24 194 34V40a9 9 0 0 0 18 0V32C212 20 218 14 240 14V0Z'/%3E%3Cg fill='none' stroke='%23fff' stroke-opacity='.6' stroke-width='2.6' stroke-linecap='round'%3E%3Cpath d='M17 32v11M109 38v16M199 32v8M63 25v3'/%3E%3C/g%3E%3C/svg%3E"); }
    .se-drop { position: absolute; top: 40px; width: 11px; height: 15px; border-radius: 60% 60% 55% 55% / 78% 78% 42% 42%; background: radial-gradient(circle at 35% 35%, #ffe9a8, #f2a516 60%, #c96a08); opacity: 0; animation: seDrop 6s cubic-bezier(.55, 0, .85, .4) infinite; }
    .se-flakes svg { position: absolute; top: -40px; fill: none; stroke: #e9a92e; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; opacity: .38; animation: seFall linear infinite; }
    .se-in { position: relative; z-index: 1; display: grid; gap: 1.75rem; padding: 92px 1.25rem 1.75rem; }
    .se-head { display: grid; justify-items: center; gap: 1.1rem; text-align: center; }
    .se-seal { position: relative; width: 150px; }
    .se-seal .of-seal { position: relative; inset: auto; width: 100%; }
    .se-pill { display: inline-block; padding: .3rem .95rem; border-radius: 999px; font-size: 12.5px; font-weight: 900; color: #fff; background: linear-gradient(135deg, #c2620a, #8a3a0c); }
    .se-title { display: block; margin: .55rem 0 .35rem; font-size: clamp(1.9rem, 4.6vw, 3.1rem); font-weight: 700; line-height: 1.3; color: #8a3f06; }
    .se-text { max-width: 30rem; font-weight: 700; color: #92560f; }
    .se .is-lg .of-timer-title { color: #8a3f06; }
    .se .is-lg .of-cell { background: #f6dca0; }
    .se .is-lg .of-cell::before { background: linear-gradient(180deg, #ffc64a, #e58f10); opacity: 1; }
    .se .is-lg b { color: #5b2305; text-shadow: 0 1px 0 rgba(255, 246, 214, .7); }
    .se .is-lg i { color: #6d2f08; text-shadow: none; }
    .se .of-last { color: #b93815; }
    .se .of-tube { background: #f8e2ae; border-color: #e9bd62; }
    .se .of-tube-note { color: #92560f; }
    .se-items { display: flex; justify-content: center; gap: 1.25rem; }
    .se-items .of-card { flex: 1 1 260px; max-width: 390px; }
    @media (max-width: 767px) {
        /* الموبايل: سحب بالعرض، وطرف البطاقة الجاية مبيّن */
        .se:not(.is-single) .se-items { justify-content: flex-start; overflow-x: auto; scroll-snap-type: x mandatory; gap: .85rem; margin-inline: -1.25rem; padding: .25rem 1.25rem 1rem; scroll-padding-inline: 1.25rem; scrollbar-width: none; }
        .se:not(.is-single) .se-items .of-card { flex: 0 0 82%; scroll-snap-align: start; }
    }
    @media (min-width: 768px) {
        .se-in { padding: 100px 2.25rem 2.25rem; gap: 2rem; }
        .se-head { justify-items: start; text-align: start; }
        .se-seal { width: 172px; }
    }
    @media (min-width: 1024px) {
        .se:not(.is-single) .se-head { grid-template-columns: auto 1fr auto; align-items: center; gap: 2.25rem; }
        .se.is-single .se-in { grid-template-columns: 1.25fr 1fr; align-items: center; padding-inline: 3.5rem; }
        .se.is-single .of-card { max-width: 430px; }
    }
    @keyframes seDrop { 0%, 8% { transform: translateY(0) scale(.3); opacity: 0; } 22% { transform: translateY(8px) scale(1); opacity: 1; } 34% { transform: translateY(14px) scale(1, 1.15); opacity: 1; } 62%, 100% { transform: translateY(330px) scale(.85, 1.2); opacity: 0; } }
    @keyframes seFall { from { transform: translate(0, 0) rotate(0); } 50% { transform: translate(26px, 420px) rotate(170deg); } to { transform: translate(-8px, 900px) rotate(340deg); } }
    @media (prefers-reduced-motion: reduce) { .se-drop, .se-flakes svg { animation: none; } .se-flakes { display: none; } }
</style>
