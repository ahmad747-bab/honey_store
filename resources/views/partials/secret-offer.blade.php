{{--
    "العرض الملكي" المخبّى بالخلية: غطا شمع بيتكسّر بـ3 كبسات ويطلع العرض السرّي.
    الشقوق هي نفسها حدود القطع اللي بتطير، فالكسر بيبيّن طبيعي. $secret من StoreController (أو null).
--}}
@if ($secret)
    @include('partials.offer-countdown-assets')
    @php
        // هندسة الغطا: سداسي، ونقطة كسر مو بالنص تماماً، و6 شقوق متعرّجة + حلقة داخلية = 12 قطعة
        $hit = [209, 189];
        $corners = $lines = [];
        foreach (range(0, 5) as $i) {
            $a = deg2rad(-90 + 60 * $i);
            $corners[] = [200 + 122 * cos($a), 200 + 122 * sin($a)];
        }
        foreach ($corners as $i => [$x, $y]) {
            [$dx, $dy] = [$x - $hit[0], $y - $hit[1]];
            $len = hypot($dx, $dy);
            $side = $i % 2 ? 1 : -1;
            $point = fn ($t, $off) => [round($hit[0] + $dx * $t - $dy / $len * $off, 1), round($hit[1] + $dy * $t + $dx / $len * $off, 1)];
            $lines[] = [$hit, $point(.2, 5 * $side), $point(.42 + .06 * ($i % 3), -7 * $side), $point(.72, 6 * $side), [round($x, 1), round($y, 1)]];
        }
        $poly = fn ($points) => implode(' ', array_map(fn ($p) => $p[0] . ',' . $p[1], $points));
        $shards = [];
        foreach ($lines as $i => $a) {
            $b = $lines[($i + 1) % 6];
            $shards[] = [$a[0], $a[1], $a[2], $b[2], $b[1]];
            $shards[] = [$a[2], $a[3], $a[4], $b[4], $b[3], $b[2]];
        }
        $hex = $poly(array_map(fn ($c) => [round($c[0], 1), round($c[1], 1)], $corners));
        $around = [];
        foreach (range(0, 5) as $i) {
            $m = deg2rad(60 * $i);
            [$cx, $cy] = [200 + 221 * cos($m), 200 + 221 * sin($m)];
            $around[] = $poly(array_map(fn ($c) => [round($c[0] - 200 + $cx, 1), round($c[1] - 200 + $cy, 1)], $corners));
        }
    @endphp

    <section id="royal" class="sh" data-no-reveal data-secret-offer x-data="secretHive({{ $secret['revealed'] ? 'true' : 'false' }}, @js(route('offers.reveal')))" :class="['is-' + state, 'taps-' + taps]">
        <span class="sh-dust" aria-hidden="true">
            @foreach ([[8, 70, 0], [19, 30, -3], [33, 82, -5], [47, 22, -1.500], [61, 64, -4], [74, 14, -2.500], [86, 78, -6], [94, 40, -.8]] as [$x, $y, $delay])
                <i style="left: {{ $x }}%; top: {{ $y }}%; animation-delay: {{ $delay }}s"></i>
            @endforeach
        </span>
        <div class="sh-stage">
            <span class="sh-rays" aria-hidden="true"></span>
            <button type="button" class="sh-hive" x-ref="hive" @click="tap($event)" :disabled="state !== 'sealed'"
                    :aria-label="lang === 'ar' ? 'اكسر غطا الخلية، كبسة ' + Math.min(3, taps + 1) + ' من 3' : 'Break the hive cap, tap ' + Math.min(3, taps + 1) + ' of 3'">
                <svg viewBox="0 0 400 400" aria-hidden="true">
                    <defs>
                        <linearGradient id="shWax" gradientUnits="userSpaceOnUse" x1="100" y1="80" x2="300" y2="320"><stop offset="0" stop-color="#ffe08a" /><stop offset=".45" stop-color="#eda01c" /><stop offset="1" stop-color="#a8500c" /></linearGradient>
                        <radialGradient id="shDeep"><stop offset="0" stop-color="#ffefb8" /><stop offset=".55" stop-color="#f6a81c" /><stop offset="1" stop-color="#7a3206" /></radialGradient>
                        <radialGradient id="shFade"><stop offset=".45" stop-color="#fff" /><stop offset="1" stop-color="#000" /></radialGradient>
                        <mask id="shMask"><rect width="400" height="400" fill="url(#shFade)" /></mask>
                        <clipPath id="shClip"><polygon points="{{ $hex }}" /></clipPath>
                    </defs>
                    <g mask="url(#shMask)" class="sh-around">
                        @foreach ($around as $cell)
                            <polygon points="{{ $cell }}" />
                        @endforeach
                    </g>
                    {{-- جوّا الخلية: عسل مضوّي، وبعد الكسر صورة المنتج --}}
                    <g clip-path="url(#shClip)">
                        <rect x="70" y="70" width="260" height="260" fill="url(#shDeep)" />
                        <image class="sh-photo" x-ref="photo" x="70" y="70" width="260" height="260" preserveAspectRatio="xMidYMid slice" @if ($secret['revealed']) href="{{ $secret['product']['image'] }}" @endif />
                    </g>
                    @unless ($secret['revealed'])
                        <g class="sh-cap" x-ref="cap">
                            @foreach ($shards as $i => $shard)
                                <g class="sh-shard" data-x="{{ round(array_sum(array_column($shard, 0)) / count($shard) - $hit[0], 1) }}" data-y="{{ round(array_sum(array_column($shard, 1)) / count($shard) - $hit[1], 1) }}">
                                    <polygon points="{{ $poly($shard) }}" fill="url(#shWax)" stroke="url(#shWax)" stroke-width="1.2" stroke-linejoin="round" />
                                    <polygon class="sh-facet" points="{{ $poly($shard) }}" fill="{{ $i % 3 ? '#fff4c9' : '#7a3206' }}" style="--o: {{ [.2, .1, .26, .16][$i % 4] }}" />
                                </g>
                            @endforeach
                            <g class="sh-cracks" fill="none" stroke-linejoin="round" stroke-linecap="round">
                                @foreach ($lines as $i => $line)
                                    <g class="{{ in_array($i, [0, 2, 4], true) ? 'c1' : 'c2' }}"><polyline class="lit" pathLength="1" points="{{ $poly($line) }}" /><polyline class="cut" pathLength="1" points="{{ $poly($line) }}" /></g>
                                @endforeach
                                <g class="c2"><polygon class="lit" pathLength="1" points="{{ $poly(array_column($lines, 2)) }}" /><polygon class="cut" pathLength="1" points="{{ $poly(array_column($lines, 2)) }}" /></g>
                            </g>
                            <text class="sh-mark" x="200" y="200" text-anchor="middle" dominant-baseline="central" x-text="lang === 'ar' ? '؟' : '?'">؟</text>
                        </g>
                    @endunless
                    <polygon class="sh-frame" points="{{ $hex }}" />
                    {{-- التاج فوق الخلية --}}
                    <g transform="translate(200 90) scale(.9) translate(-200 -90)">@include('partials.royal-crown')</g>
                </svg>
            </button>
            <span class="sh-flash" x-ref="flash" aria-hidden="true"></span>
        </div>

        <div class="sh-copy" x-ref="copy" aria-live="polite">
            @if ($secret['revealed'])
                @include('partials.secret-offer-content', ['product' => $secret['product']])
            @else
                <div class="sh-sealed">
                    <x-t as="p" class="sh-eyebrow" ar="أقوى عرض عنا، وما بيطلع دايماً" en="Our strongest offer, and it's rare" />
                    <x-t as="h2" class="sh-title font-display honey-text" ar="العرض الملكي" en="The Royal Offer" />
                    <p class="sh-hint" x-text="hint()"></p>
                    <div class="sh-steps" aria-hidden="true">
                        @foreach ([1, 2, 3] as $n)<i :class="taps >= {{ $n }} ? 'is-on' : ''"></i>@endforeach
                    </div>
                    {{-- عرض قوي وقصير: وقته مبيّن من قبل الكسر --}}
                    <p class="sh-closes" role="timer" aria-live="off" :class="lastDay ? 'is-last' : ''"
                       x-data="offerCountdown(@js($secret['product']['endsAt']), @js(now()->toIso8601String()), @js($secret['product']['startsAt']))">
                        <x-t ar="⏳ بيختفي بعد" en="⏳ Gone in" /> <b dir="ltr" x-text="h + ':' + m + ':' + s"></b>
                    </p>
                </div>
            @endif
        </div>
    </section>

    <script>
        window.secretHive = (revealed, url) => ({
            state: revealed ? 'open' : 'sealed',   // sealed → breaking → open
            taps: revealed ? 3 : 0,
            error: '',
            calm: matchMedia('(prefers-reduced-motion: reduce)').matches,

            hint() {
                const ar = document.documentElement.lang !== 'en' && this.lang === 'ar';
                if (this.error) return this.error;
                return (ar ? ['النحل خبّاه وختم عليه بالشمع. اكسره بـ3 كبسات.', 'تشقّق الشمع! كمّل.', 'الضو عم يطلع… كبسة وحدة بس!', 'عم تنفتح…']
                    : ['The bees hid it and sealed it with wax. Break it in 3 taps.', 'The wax cracked! Keep going.', 'Light is coming through… one more tap!', 'Opening…'])[this.taps];
            },

            async tap(event) {
                if (this.state !== 'sealed') return;
                this.error = '';
                this.taps++;
                navigator.vibrate?.(this.taps === 3 ? [30, 40, 70] : 25);
                this.shake(this.taps);
                this.chips(event, 5 + this.taps * 3);
                if (this.taps < 3) return;

                this.state = 'breaking';
                const wait = new Promise((r) => setTimeout(r, this.calm ? 0 : 520));   // لحظة توتّر قبل الانفجار
                try {
                    const response = await fetch(url, { method: 'POST', headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': window.HONEY_CART_CONFIG.csrf } });
                    const data = await response.json().catch(() => ({}));
                    if (!response.ok) throw new Error(response.status === 404 ? data.message : '');
                    await this.loadPhoto(data.image);
                    await wait;
                    this.open(data);
                } catch (e) {
                    this.state = 'sealed';
                    this.taps = 2;
                    this.error = e.message && !(e instanceof TypeError) ? e.message
                        : (this.lang === 'ar' ? 'ما انكسرت هالمرة. جرّب كبسة كمان.' : "It didn't break this time. Tap once more.");
                }
            },

            loadPhoto(src) {
                return new Promise((done) => {
                    if (!src) return done();
                    const img = new Image();
                    img.onload = img.onerror = () => { this.$refs.photo.setAttribute('href', src); done(); };
                    img.src = src;
                    setTimeout(done, 2500);
                });
            },

            open(data) {
                // السعر الجديد للصفحة والسلة (المنتج ممكن يكون بالسلة أصلاً بسعره العادي)
                this.products = [data.product, ...this.products];
                Alpine.store('cart').syncFromCatalog([data.product]);
                this.state = 'open';
                const cap = this.$refs.cap;
                if (this.calm) { cap.remove(); this.$refs.copy.innerHTML = data.html; return; }

                cap.querySelectorAll('.sh-cracks, .sh-mark').forEach((el) => el.remove());
                cap.querySelectorAll('.sh-shard').forEach((shard) => {
                    const x = Number(shard.dataset.x), y = Number(shard.dataset.y), len = Math.hypot(x, y) || 1;
                    const power = 110 + Math.random() * 90, spin = (Math.random() - .5) * 420;
                    const tx = x / len * power, ty = y / len * power;
                    shard.animate([
                        { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1, easing: 'cubic-bezier(.1, .8, .3, 1)' },
                        { transform: `translate(${tx}px, ${ty - 25}px) rotate(${spin * .6}deg) scale(1.04)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5, 0, .9, .6)' },
                        { transform: `translate(${tx * 1.35}px, ${ty + 210}px) rotate(${spin}deg) scale(.8)`, opacity: 0 },
                    ], { duration: 1150 + Math.random() * 350, fill: 'forwards' });
                });
                this.$refs.flash.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .18 }, { transform: 'scale(2.1)', opacity: 0 }], { duration: 900, easing: 'ease-out' });
                honeyBurst(this.$refs.hive, 22);
                this.$refs.copy.firstElementChild.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 280, fill: 'forwards' });
                setTimeout(() => { this.$refs.copy.innerHTML = data.html; }, 300);
                setTimeout(() => cap.remove(), 1700);
            },

            shake(force) {
                if (this.calm) return;
                const d = 3 + force * 2.5;
                this.$refs.hive.animate([
                    { transform: 'scale(1)' }, { transform: `scale(.95) rotate(${-force}deg)` }, { transform: `translate(${d}px, 0) rotate(${force}deg)` },
                    { transform: `translate(${-d * .7}px, 2px) rotate(${-force * .6}deg)` }, { transform: `translate(${d * .35}px, 0)` }, { transform: 'none' },
                ], { duration: 380, easing: 'ease-out' });
            },

            /** فتات شمع من مكان الكبسة */
            chips(event, count) {
                if (this.calm) return;
                const box = this.$refs.hive.getBoundingClientRect();
                const px = event.clientX || box.left + box.width / 2, py = event.clientY || box.top + box.height / 2;
                for (let i = 0; i < count; i++) {
                    const chip = document.createElement('span');
                    chip.className = 'sh-chip';
                    const size = 5 + Math.random() * 9;
                    Object.assign(chip.style, { left: px + 'px', top: py + 'px', width: size + 'px', height: size + 'px' });
                    document.body.appendChild(chip);
                    const x = (Math.random() - .5) * 170, y = -30 - Math.random() * 70, spin = Math.random() * 500;
                    chip.animate([
                        { transform: 'translate(-50%, -50%)', opacity: 1, easing: 'ease-out' },
                        { transform: `translate(${x * .7}px, ${y}px) rotate(${spin * .5}deg)`, opacity: 1, offset: .4, easing: 'ease-in' },
                        { transform: `translate(${x}px, 130px) rotate(${spin}deg)`, opacity: 0 },
                    ], { duration: 750 + Math.random() * 300 }).onfinish = () => chip.remove();
                }
            },
        });
    </script>

    <style>
        .sh::before { content: ''; position: absolute; inset: 9px; z-index: 1; border-radius: 1.55rem; border: 1px solid rgba(255, 207, 102, .42); pointer-events: none; }
        .sh-dust { position: absolute; inset: 0; pointer-events: none; }
        .sh-dust i { position: absolute; width: 5px; height: 5px; border-radius: 50%; background: #ffd978; box-shadow: 0 0 10px 2px rgba(255, 205, 100, .7); opacity: 0; animation: shDust 6.5s ease-in-out infinite; }
        .sh-crown { transform-box: fill-box; transform-origin: 50% 100%; filter: drop-shadow(0 8px 10px rgba(0, 0, 0, .45)); animation: shCrownIn .9s cubic-bezier(.3, 1.5, .5, 1) both, shCrown 5s 1s ease-in-out infinite; }
        .is-breaking .sh-crown { animation: shCrownHop .3s ease-in-out infinite; }
        .is-open .sh-crown { animation: shCrownWin 1.1s cubic-bezier(.3, 1.4, .5, 1), shCrown 5s 1.1s ease-in-out infinite; }
        .sh { position: relative; overflow: hidden; scroll-margin-top: var(--of-stop, 150px); display: grid; align-items: center; gap: 1rem; padding: 1.75rem 1.25rem 2rem; border-radius: 2rem; color: #fff;
            background: radial-gradient(circle at 50% 24%, #6a3208, #2a1204 62%, #1a0a02); box-shadow: 0 30px 60px -30px rgba(40, 15, 0, .85); }
        .sh-stage { position: relative; width: min(100%, 300px); margin: 0 auto; }
        .sh-hive { position: relative; z-index: 2; display: block; width: 100%; cursor: pointer; border-radius: 40px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
        .sh-hive:disabled { cursor: default; }
        .sh-hive:focus-visible { outline: 3px solid #ffd978; outline-offset: -14px; }
        .sh-hive svg { display: block; width: 100%; height: auto; overflow: visible; }
        .sh-around polygon { fill: rgba(255, 190, 70, .1); stroke: rgba(255, 200, 90, .4); stroke-width: 3; }
        .sh-frame { fill: none; stroke: #ffcf66; stroke-width: 7; stroke-linejoin: round; filter: drop-shadow(0 6px 14px rgba(0, 0, 0, .5)); }
        .sh-shard { transform-box: fill-box; transform-origin: center; }
        .sh-facet { opacity: 0; transition: opacity .35s; }
        .taps-1 .sh-facet { opacity: calc(var(--o) * .45); }
        .taps-2 .sh-facet, .taps-3 .sh-facet { opacity: var(--o); }
        .sh-mark { font: 900 104px 'El Messiri', 'Cairo', sans-serif; fill: #8f4408; opacity: .8; transition: opacity .3s; filter: drop-shadow(0 2px 0 rgba(255, 240, 190, .75)); }
        .taps-1 .sh-mark { opacity: .5; } .taps-2 .sh-mark { opacity: .22; } .taps-3 .sh-mark { opacity: 0; }
        .sh-cracks polyline, .sh-cracks polygon { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset .4s cubic-bezier(.2, .9, .3, 1), opacity .05s; }
        .sh-cracks .cut { stroke: #4a1f04; stroke-width: 2.6; }
        .sh-cracks .lit { stroke: #fff2b8; stroke-width: 7; filter: blur(2.5px); }
        .taps-1 .c1 > *, .taps-2 .sh-cracks g > *, .taps-3 .sh-cracks g > * { stroke-dashoffset: 0; opacity: 1; }
        .taps-1 .c1 .lit { opacity: .4; }
        .taps-3 .cut { stroke: #fff8dc; }
        .sh-photo { opacity: 0; transform: scale(1.25); transform-origin: 200px 200px; transition: opacity .5s .1s, transform 1.1s .1s cubic-bezier(.16, 1, .3, 1); }
        .is-open .sh-photo { opacity: 1; transform: none; }
        .sh-rays { position: absolute; inset: -34%; border-radius: 50%; opacity: 0; transition: opacity .7s; animation: shSpin 26s linear infinite;
            background: repeating-conic-gradient(rgba(255, 208, 100, .5) 0 7deg, transparent 7deg 20deg); -webkit-mask: radial-gradient(circle, #000 28%, transparent 68%); mask: radial-gradient(circle, #000 28%, transparent 68%); }
        .taps-1 .sh-rays { opacity: .14; } .taps-2 .sh-rays { opacity: .4; } .taps-3 .sh-rays { opacity: .8; } .is-open .sh-rays { opacity: .55; }
        .is-sealed.taps-0 .sh-hive { animation: shBreath 3.2s ease-in-out infinite; }
        .is-breaking .sh-hive { animation: shTremble .09s linear infinite; }
        .sh-flash { position: absolute; inset: 0; z-index: 3; border-radius: 50%; opacity: 0; pointer-events: none; background: radial-gradient(circle, #fffdf0 0, rgba(255, 220, 120, .85) 35%, transparent 68%); }
        .sh-copy { position: relative; z-index: 4; min-height: 250px; display: grid; align-content: center; text-align: center; }
        .sh-eyebrow { display: inline-block; padding: .35rem .95rem; border-radius: 999px; font-size: 13px; font-weight: 800; color: #ffe2a3; background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 214, 120, .35); }
        .sh-title { display: block; margin: .7rem 0 .4rem; font-size: clamp(2.2rem, 5.6vw, 3.7rem); font-weight: 700; line-height: 1.35; }
        .sh-hint { min-height: 1.8em; font-size: 1.05rem; font-weight: 700; color: #ffeec4; }
        .sh-steps { display: flex; justify-content: center; gap: .5rem; margin-top: 1rem; }
        .sh-closes { margin-top: 1.1rem; font-size: 14px; font-weight: 700; color: rgba(255, 238, 196, .9); }
        .sh-closes b { display: inline-block; min-width: 5.2em; font-size: 1.15rem; font-weight: 900; font-variant-numeric: tabular-nums; color: #ffd36b; }
        .sh-closes.is-last b { color: #ffb199; }
        .sh-steps i { width: 26px; height: 29px; background: rgba(255, 255, 255, .16); clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); transition: background .3s, transform .4s cubic-bezier(.3, 1.8, .5, 1); }
        .sh-steps i.is-on { background: linear-gradient(180deg, #ffe08a, #ee9c12); transform: scale(1.15); }
        .sh-open > * { animation: shRise .65s cubic-bezier(.16, 1, .3, 1) both; }
        .sh-open > :nth-child(2) { animation-delay: .08s; } .sh-open > :nth-child(3) { animation-delay: .16s; } .sh-open > :nth-child(4) { animation-delay: .24s; } .sh-open > :nth-child(n+5) { animation-delay: .32s; }
        .sh-price { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: .3rem .6rem; font-weight: 700; color: #ffeec4; }
        .sh-price b { font-size: 2.3rem; font-weight: 900; color: #fff; line-height: 1.2; }
        .sh-price s { opacity: .65; font-size: 1.1rem; }
        .sh-note { margin: .3rem 0 .9rem; font-size: 14px; font-weight: 600; color: rgba(255, 238, 196, .9); }
        .sh-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: .75rem; margin-top: 1.1rem; }
        .sh-chip { position: fixed; z-index: 9999; pointer-events: none; clip-path: polygon(20% 0, 100% 25%, 75% 100%, 0 70%); background: linear-gradient(135deg, #ffe08a, #d17a0c); }
        @media (min-width: 768px) {
            .sh { grid-template-columns: minmax(0, 390px) 1fr; gap: 2.5rem; padding: 2rem 3rem; background: radial-gradient(circle at 76% 50%, #6a3208, #2a1204 58%, #1a0a02); }
            [dir="ltr"] .sh { background: radial-gradient(circle at 24% 50%, #6a3208, #2a1204 58%, #1a0a02); }
            .sh-stage { width: 100%; }
            .sh-copy { text-align: start; min-height: 320px; }
            .sh-steps, .sh-price, .sh-actions { justify-content: flex-start; }
        }
        .sh-open .sh-title { font-size: clamp(1.8rem, 4.4vw, 2.8rem); }
        .sh-glint { transform-box: fill-box; transform-origin: center; opacity: 0; animation: shGlint 3.6s ease-in-out infinite; }
        @keyframes shGlint { 0%, 60%, 100% { transform: scale(0) rotate(0); opacity: 0; } 78% { transform: scale(1) rotate(45deg); opacity: 1; } }
        @keyframes shDust { 0%, 100% { transform: translateY(14px); opacity: 0; } 50% { transform: translateY(-22px); opacity: .8; } }
        @keyframes shCrownIn { from { transform: translateY(-90px) rotate(-14deg); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes shCrown { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-2.5deg); } 70% { transform: rotate(2.5deg); } }
        @keyframes shCrownHop { 50% { transform: translateY(-9px) rotate(3deg); } }
        @keyframes shCrownWin { 35% { transform: translateY(-16px) rotate(-14deg) scale(1.06); } 100% { transform: none; } }
        @keyframes shSpin { to { transform: rotate(1turn); } }
        @keyframes shBreath { 50% { transform: scale(1.025); } }
        @keyframes shTremble { 0% { transform: translate(1.5px, -1px); } 50% { transform: translate(-1.5px, 1px); } 100% { transform: translate(1px, 1px); } }
        @keyframes shRise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .sh-rays, .sh-hive, .sh-crown, .sh-glint, .sh-dust i, .sh-open > * { animation: none !important; } .sh-photo, .sh-cracks * { transition: none !important; } }
    </style>
@endif
