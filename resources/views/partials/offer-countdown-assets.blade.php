{{-- سكربت وتنسيق العدّاد (مرة واحدة بالصفحة) --}}
@once
    <script>
        // الوقت محسوب على ساعة السيرفر، فلو كانت ساعة جهاز الزبون غلط بيضل العدّاد صح
        window.offerCountdown = (endsAt, serverNow, startsAt) => ({
            d: '00', h: '00', m: '00', s: '00', left: 1, lastDay: false, timer: null,
            skew: new Date(serverNow).getTime() - Date.now(),
            init() { this.update(); this.timer = setInterval(() => this.update(), 1000); },
            destroy() { clearInterval(this.timer); },
            update() {
                const end = new Date(endsAt).getTime();
                const now = Date.now() + this.skew;
                const secs = Math.floor((end - now) / 1000);
                const pad = (n) => String(n).padStart(2, '0');
                const t = Math.max(0, secs);
                this.d = pad(Math.floor(t / 86400));
                this.h = pad(Math.floor(t % 86400 / 3600));
                this.m = pad(Math.floor(t % 3600 / 60));
                this.s = pad(t % 60);
                // "آخر النقط": آخر يوم للعرض العادي، وآخر ساعة للعرض القصير (أقل من يوم)
                const short = startsAt && end - new Date(startsAt).getTime() < 86400000;
                this.lastDay = t < (short ? 3600 : 86400);
                if (startsAt) this.left = Math.min(1, Math.max(0, (end - now) / (end - new Date(startsAt).getTime())));
                if (secs <= 0) {
                    // خلص العرض والصفحة مفتوحة: نحدّثها لترجع الأسعار الصحيحة
                    clearInterval(this.timer);
                    setTimeout(() => location.reload(), 1500);
                }
            },
            tick(el) { el.classList.remove('is-tick'); void el.offsetWidth; el.classList.add('is-tick'); },
        });
    </script>
    <style>
        .of-count { display: inline-flex; gap: .5rem; }
        .of-cell { position: relative; display: grid; justify-items: center; align-content: center; overflow: hidden; isolation: isolate; border-radius: 14px; }
        .of-cell b { font-variant-numeric: tabular-nums; font-weight: 900; line-height: 1.1; display: block; }
        .of-cell i { font-style: normal; font-weight: 700; }
        /* العسل جوّا الخلية: مستواه بينزل مع الرقم */
        .of-cell::before { content: ''; position: absolute; inset: 0; z-index: -1; transform-origin: bottom; transform: scaleY(var(--lvl, 1)); transition: transform .9s cubic-bezier(.22, 1, .36, 1); }
        .is-lg .of-timer-title { margin-bottom: .6rem; font-size: 14px; font-weight: 800; color: #ffeec4; }
        .is-lg .of-cell { width: 82px; height: 92px; border-radius: 0; background: rgba(255, 255, 255, .13); clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
        .is-lg .of-cell::before { background: linear-gradient(180deg, #ffc94a, #c96a08); opacity: .75; }
        .is-lg b { font-size: 1.75rem; color: #fff; text-shadow: 0 2px 6px rgba(60, 25, 0, .75); }
        .is-lg i { font-size: 11px; color: #fff; text-shadow: 0 1px 4px rgba(60, 25, 0, .9); }
        .is-lg .of-count { gap: .35rem; }
        .is-sm .of-count { gap: .3rem; }
        .is-sm .of-cell { min-width: 44px; padding: .3rem .2rem; background: #fff7e2; border: 1px solid #f5dfa8; border-radius: 10px; }
        .is-sm .of-cell::before { background: #ffe3a0; opacity: .7; }
        .is-sm b { font-size: 15px; color: #8a4a12; }
        .is-sm i { font-size: 9.5px; color: #a16207; }
        .is-sm.is-last-day .of-cell { background: #fff0ec; border-color: #f7b9a5; }
        .is-sm.is-last-day .of-cell::before { background: #ffcdb9; }
        .is-sm.is-last-day b { color: #b91c1c; }
        .of-last { display: inline-block; color: #ffb199; animation: ofPulse 1.2s ease-in-out infinite; }
        .of-tube { position: relative; height: 14px; max-width: 350px; margin: .95rem 0 0; border-radius: 999px; background: rgba(255, 255, 255, .13); border: 1px solid rgba(255, 214, 120, .35); }
        .of-tube-fill { position: absolute; inset-block: 1px; inset-inline-start: 1px; width: calc(var(--left, 1) * 100% - 2px); min-width: 12px; border-radius: 999px; background: linear-gradient(180deg, #ffdf80, #f0a010 60%, #c97508); transition: width 1s linear; }
        .of-tube-fill em { position: absolute; inset-inline-end: -13px; top: -9px; font-style: normal; font-size: 21px; animation: ofHover 1.1s ease-in-out infinite; }
        .of-tube-note { margin-top: .4rem; font-size: 12px; font-weight: 700; color: rgba(255, 238, 196, .85); }
        .of-open { font-size: 12.5px; font-weight: 800; color: inherit; }
        .is-tick { animation: ofTick .35s cubic-bezier(.22, 1, .36, 1); }
        @keyframes ofTick { from { transform: translateY(-5px); opacity: .35; } to { transform: none; opacity: 1; } }
        @keyframes ofHover { 50% { transform: translateY(-4px) rotate(-7deg); } }
        @keyframes ofPulse { 50% { opacity: .6; transform: scale(1.03); } }
        @media (max-width: 767px) { .of-tube { margin-inline: auto; } }
        @media (max-width: 420px) { .is-lg .of-cell { width: 70px; height: 79px; } .is-lg b { font-size: 1.45rem; } }
        @media (prefers-reduced-motion: reduce) { .is-tick, .of-last, .of-tube-fill em { animation: none; } }
    </style>
@endonce
