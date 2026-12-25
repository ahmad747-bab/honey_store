{{--
    قطرات العسل المتحركة (مستقل: بدون Alpine أو Tailwind — يُستخدم أيضاً في صفحات الأخطاء).

    يرسم داخل كل عنصر:
      .drip      => قطرات عسل تنزل من أسفل العنصر
      .drip-top  => قطرات بلون var(--drip-top) تنزل من أعلى العنصر (أعلى الفوتر)
                    أو بلون العسل إذا كان على العنصر data-drip-color="honey"
      data-drip-size=".6" => قطرات أقصر، والنقطة تختفي قبل ما توصل للمحتوى (بانرات لوحة الإدارة)

    الشكل: شريط + قطرات بقاعدة عريضة تنحني بنعومة ثم تضيق وتنتهي برأس مدوّر، مرسومة كمسار SVG
    واحد (تبدو كقطعة عسل واحدة). الحركة: كل قطرة تطول ببطء، وبعضها تنفصل منها نقطة تسقط
    بالجاذبية ثم ترتد القطرة. تتوقف الحركة عندما يكون العنصر خارج الشاشة أو مع "تقليل الحركة".
--}}
<style>
    .drip.has-live-drips::after, .drip-top.has-live-drips::before { display: none; }
    .drip-live { position: absolute; inset-inline: 0; top: calc(100% - 1px); height: 0; z-index: 2; pointer-events: none; }
    .drip[class*="rounded"] > .drip-live { inset-inline: 1.75rem; }
    .drip-live.is-top { top: -1px; }
    .drip-live svg { position: absolute; top: 0; left: 0; overflow: visible; display: block; }
    .drip-live:not(.is-plain) svg { filter: drop-shadow(0 3px 3px rgba(120, 53, 15, .22)); }
</style>
<script>
    (function () {
        if (window.__honeyDrips) return;
        window.__honeyDrips = true;

        const NS = 'http://www.w3.org/2000/svg';
        const BAND = 7;                    // سماكة شريط العسل
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const layers = [];
        let uid = 0;

        const easeInOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const easeOutBack = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

        function el(name, attrs) {
            const n = document.createElementNS(NS, name);
            for (const k in attrs) n.setAttribute(k, attrs[k]);
            return n;
        }

        // مسار قطرة واحدة: قاعدة عريضة تنحني بنعومة من الشريط إلى جانبين متوازيين ورأس نصف دائري.
        // لا يوجد تضييق في أي نقطة، فالقطرة القصيرة تبدو نتوءاً مدوّراً والطويلة تمتد بنعومة.
        function dropPath(x, L, d) {
            const b = d.base, w = d.bulb, H = BAND - .5;
            L = Math.max(L, w * 1.4);
            const low = H + L - w;                 // بداية نصف الدائرة
            const k = Math.max(0, low - H);
            return `M${x - b} ${H}`
                + `C${x - b * .5} ${H} ${x - w} ${H + k * .2} ${x - w} ${low}`
                + `A${w} ${w} 0 0 0 ${x + w} ${low}`
                + `C${x + w} ${H + k * .2} ${x + b * .5} ${H} ${x + b} ${H}Z`;
        }

        function build(host, index) {
            const isTop = host.classList.contains('drip-top');
            const honey = !isTop || host.dataset.dripColor === 'honey';
            let layer = host.querySelector(':scope > .drip-live');
            if (!layer) {
                layer = document.createElement('div');
                layer.className = 'drip-live' + (isTop ? ' is-top' : '') + (honey ? '' : ' is-plain');
                layer.setAttribute('aria-hidden', 'true');
                host.appendChild(layer);
            }
            const W = Math.round(layer.getBoundingClientRect().width);
            if (!W || Number(layer.dataset.w) === W) return;
            layer.dataset.w = String(W);

            // قطرات بمسافات متقاربة وأحجام متفاوتة (ثابتة لكل صفحة)
            let seed = 11 + index * 37;
            const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
            const count = Math.max(4, Math.round(W / 105));
            const size = Number(host.dataset.dripSize) || 1;
            const drops = [];
            for (let i = 0; i < count; i++) {
                const bulb = (4.5 + rnd() * 3.5) * (.4 + .6 * size);
                drops.push({
                    x: ((i + .25 + rnd() * .5) / count) * W,
                    bulb,
                    base: bulb * (2.4 + rnd() * 1.4),
                    len: ((isTop ? 12 : 18) + rnd() * (isTop ? 14 : 24)) * size,
                    period: 6500 + rnd() * 5500,
                    phase: rnd(),
                    falls: rnd() > .35,
                    lastCycle: -1,
                    L: 0,
                });
            }
            const maxLen = Math.max(...drops.map(d => d.len)) * 1.3 + 12;

            const id = 'hd' + (++uid);
            const svg = el('svg', { width: W, height: BAND + maxLen, viewBox: `0 0 ${W} ${BAND + maxLen}` });
            const defs = el('defs', {});
            let fill;
            if (honey) {
                const g = el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: BAND + maxLen * .8, gradientUnits: 'userSpaceOnUse' });
                [['0', '#c27408'], ['.35', '#ec9a10'], ['.75', '#f7b429'], ['1', '#ffcf5c']].forEach(([o, c]) => g.appendChild(el('stop', { offset: o, 'stop-color': c })));
                defs.appendChild(g);
                fill = `url(#${id}g)`;
            } else {
                fill = getComputedStyle(host).getPropertyValue('--drip-top').trim() || '#fff8ec';
            }
            svg.appendChild(defs);

            const shape = el('path', { fill });
            svg.appendChild(shape);
            // لمعة الشريط
            if (honey) svg.appendChild(el('rect', { x: 0, y: 1.6, width: W, height: 1.3, fill: '#fff3c4', opacity: .35 }));
            const shines = drops.map(() => {
                if (!honey) return null;
                const s = el('ellipse', { fill: '#fff6d5', opacity: .6 });
                svg.appendChild(s);
                return s;
            });
            const fallLayer = el('g', {});
            svg.appendChild(fallLayer);

            layer.replaceChildren(svg);
            host.classList.add('has-live-drips');

            const entry = { layer, svg, shape, shines, fallLayer, drops, fill, W, life: size < 1 ? .36 : .75, visible: true, falling: [] };
            const old = layers.findIndex(l => l.layer === layer);
            if (old >= 0) layers.splice(old, 1, entry); else layers.push(entry);
            draw(entry, performance.now(), true);
        }

        // الطول عبر الدورة: يطول ببطء ثم (للقطرات الساقطة) ينفصل رأسها ويرتد قصيراً
        function lengthAt(d, p) {
            if (!d.falls) return d.len * (.82 + .2 * (.5 - .5 * Math.cos(p * Math.PI * 2)));
            if (p < .82) return d.len * (.62 + .66 * easeInOut(p / .82));
            return d.len * (1.28 - .66 * easeOutBack((p - .82) / .18));
        }

        function draw(entry, now, staticOnly) {
            let path = `M0 0H${entry.W}V${BAND}H0Z`;
            entry.drops.forEach((d, i) => {
                const t = now / d.period + d.phase;
                const cycle = Math.floor(t);
                const p = reduce || staticOnly ? .55 : t - cycle;
                const L = lengthAt(d, p);
                d.L = L;
                path += dropPath(d.x, L, d);
                const s = entry.shines[i];
                if (s) {
                    const tip = BAND - .5 + Math.max(L, d.bulb * 1.4);
                    s.setAttribute('cx', d.x - d.bulb * .45);
                    s.setAttribute('cy', tip - d.bulb * .95);
                    s.setAttribute('rx', d.bulb * .26);
                    s.setAttribute('ry', d.bulb * .42);
                }
                // انفصال نقطة عند نهاية التمدد
                if (!reduce && !staticOnly && d.falls && p >= .82 && d.lastCycle !== cycle) {
                    d.lastCycle = cycle;
                    if (entry.visible) spawnDrop(entry, d, now);
                }
            });
            entry.shape.setAttribute('d', path);
        }

        function spawnDrop(entry, d, now) {
            const r = d.bulb * .82;
            const node = el('ellipse', { cx: d.x, rx: r, ry: r * 1.15, fill: entry.fill });
            entry.fallLayer.appendChild(node);
            entry.falling.push({ node, y0: BAND + d.len * 1.28 - d.bulb * .9, start: now, r });
        }

        function tick(now) {
            layers.forEach(entry => {
                if (!entry.visible || !entry.layer.isConnected) return;
                draw(entry, now, false);
                entry.falling = entry.falling.filter(f => {
                    const t = (now - f.start) / 1000;
                    if (t > entry.life) { f.node.remove(); return false; }
                    const y = f.y0 + 6 + 420 * t * t;              // جاذبية
                    f.node.setAttribute('cy', y);
                    f.node.setAttribute('ry', f.r * (1.15 + t * .5));
                    f.node.setAttribute('opacity', t < entry.life * .6 ? 1 : Math.max(0, 1 - (t - entry.life * .6) / (entry.life * .4)));
                    return true;
                });
            });
            requestAnimationFrame(tick);
        }

        function setup() {
            document.querySelectorAll('.drip, .drip-top').forEach(build);
            if ('IntersectionObserver' in window) {
                const io = new IntersectionObserver(entries => entries.forEach(e => {
                    const l = layers.find(x => x.layer.parentElement === e.target);
                    if (l) l.visible = e.isIntersecting;
                }), { rootMargin: '80px' });
                document.querySelectorAll('.drip, .drip-top').forEach(h => io.observe(h));
            }
            if (!reduce) requestAnimationFrame(tick);
        }

        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => document.querySelectorAll('.drip, .drip-top').forEach(build), 200);
        });

        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
        else setup();
    })();
</script>
