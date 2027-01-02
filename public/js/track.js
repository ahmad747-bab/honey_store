/*
 * خريطة التوصيل المباشر. مشتركة بين:
 *   - صفحة تتبّع الزبون (track/page) و«طلباتي» (partials/live-track): عنصر عليه data-track
 *   - صفحة المندوب (js/courier.js): تستعمل HoneyMap فقط
 */
(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const leaflet = () => (window.L ? Promise.resolve(window.L) : window.loadLeaflet());
    const BEE = '<div class="trk-bee"><i></i><svg viewBox="0 0 64 50"><use href="#bee-symbol"/></svg></div>';
    const HOME = '<div class="trk-home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.500l8-7 8 7V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19zM9.500 20.500v-6h5v6"/></svg></div>';

    /** المسافة بالأمتار */
    function meters(a, b) {
        const r = Math.PI / 180;
        const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
        return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
    }

    /** نحلة (المندوب) تطير بنعومة لبيت الزبون، وتترك وراءها خيط عسل */
    class HoneyMap {
        /** top = ما يغطيه شيء فوق الخريطة (شريط «آخر تحديث») حتى لا تختفي النحلة تحته */
        static async open(el, { drag = true, top = 62 } = {}) {
            const L = await leaflet();
            return new HoneyMap(L, el, drag, top);
        }

        constructor(L, el, drag, top) {
            this.L = L;
            this.top = top;
            this.el = el;
            el.dir = 'ltr';
            this.map = L.map(el, { zoomControl: false, dragging: drag, scrollWheelZoom: false, attributionControl: true, zoomSnap: .25 }).setView([33.5138, 36.2765], 12);
            this.map.attributionControl.setPrefix(false);
            const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, keepBuffer: 4, attribution: '&copy; OpenStreetMap' }).addTo(this.map);
            // نت متقطع: القطعة التي لم تصل تُطلب من جديد بدل ما يبقى مكانها فاضي
            tiles.on('tileerror', ({ tile }) => {
                tile.tries = (tile.tries ?? 0) + 1;
                if (tile.tries <= 5) setTimeout(() => { if (tile.isConnected) tile.src = String(tile.src); }, 1500 * tile.tries);
            });
            this.trail = L.polyline([], { color: '#f2a516', weight: 6, opacity: .85, lineCap: 'round', lineJoin: 'round' }).addTo(this.map);
            this.road = L.polyline([], { color: '#8a4208', weight: 3, opacity: .7, dashArray: '1 9', lineCap: 'round' }).addTo(this.map);
            this.free = 0;   // الزبون حرّك الخريطة بيده: لا نرجّعها فوراً
            this.map.on('dragstart', () => { this.free = Date.now(); el.dispatchEvent(new CustomEvent('trk:free', { bubbles: true })); });
            new ResizeObserver(() => { this.map.invalidateSize(); this.frame(true); }).observe(el);
        }

        icon(html) { return this.L.divIcon({ className: 'trk-pin', html, iconSize: [0, 0] }); }

        home(to) {
            if (! to) return;
            this.to = to;
            if (this.house) this.house.setLatLng(to); else this.house = this.L.marker(to, { icon: this.icon(HOME), interactive: false, keyboard: false }).addTo(this.map);
            this.frame();
        }

        /** الدائرة تظهر فقط عندما تكون الإشارة تقريبية */
        move(at, accuracy = 0) {
            const from = this.at;
            this.at = at;
            if (! this.bee) {
                this.bee = this.L.marker(at, { icon: this.icon(BEE), interactive: false, keyboard: false, zIndexOffset: 500 }).addTo(this.map);
                this.halo = this.L.circle(at, { radius: 0, stroke: false, fillColor: '#f2a516', fillOpacity: .16, interactive: false }).addTo(this.map);
            }
            this.halo.setRadius(accuracy > 80 ? accuracy : 0);
            cancelAnimationFrame(this.raf);
            const jump = ! from || still || document.hidden || meters(from, at) > 3000;
            if (from && Math.abs(at.lng - from.lng) > .00002) this.bee.getElement().classList.toggle('is-right', at.lng > from.lng);
            if (jump) {
                if (from && meters(from, at) > 3000) this.trail.setLatLngs([]);
                this.trail.addLatLng(at);
                this.place(at);
            } else {
                const start = this.bee.getLatLng(), t0 = performance.now(), last = this.trail.getLatLngs();
                last.push(this.L.latLng(start));
                const step = (t) => {
                    const k = Math.min(1, (t - t0) / 3600);
                    const p = this.L.latLng(start.lat + (at.lat - start.lat) * k, start.lng + (at.lng - start.lng) * k);
                    last[last.length - 1] = p;
                    this.trail.setLatLngs(last);
                    this.place(p);
                    if (k < 1) this.raf = requestAnimationFrame(step); else last.push(p);
                };
                this.raf = requestAnimationFrame(step);
            }
            this.frame();
        }

        place(p) {
            this.bee.setLatLng(p);
            this.halo.setLatLng(p);
            this.road.setLatLngs(this.to ? [p, this.to] : []);
        }

        /** النحلة والبيت بكادر واحد. force = زر «رجّعني» أو تغيّر حجم الشاشة */
        frame(force = false) {
            if (! force && Date.now() - this.free < 20000) return;
            const points = [this.at, this.to].filter(Boolean);
            if (! points.length) return;
            const animate = ! still && ! force;
            if (points.length === 1) return void this.map.setView(points[0], 15, { animate });
            const box = this.L.latLngBounds(points);
            if (! force && this.framed && this.fits(points, box)) return;
            this.framed = true;
            this.map.fitBounds(box, { animate, maxZoom: 16.5, paddingTopLeft: [58, this.top], paddingBottomRight: [58, 60] });
        }

        /** الاثنين باينين والتقريب مناسب: لا نحرّك الخريطة مع كل خطوة (كل تقريب جديد = صور جديدة عالنت) */
        fits(points, box) {
            const size = this.map.getSize();
            const seen = points.every((p) => { const c = this.map.latLngToContainerPoint(p); return c.x > 40 && c.x < size.x - 40 && c.y > this.top - 8 && c.y < size.y - 34; });
            return seen && Math.min(16.5, this.map.getBoundsZoom(box, false, this.L.point(116, this.top + 60))) - this.map.getZoom() < 1;
        }

        /** المندوب راح لغيره: ما تبقى نحلته ولا خيطه للمرة الجاية */
        forget() {
            cancelAnimationFrame(this.raf);
            this.bee?.remove(); this.halo?.remove();
            this.bee = this.halo = this.at = null;
            this.framed = false;
            this.trail.setLatLngs([]); this.road.setLatLngs([]);
        }

        center() { this.free = 0; this.frame(true); }
    }

    const en = () => document.documentElement.lang === 'en';

    /** قبل 12 ثانية، قبل 3 دقائق */
    function ago(seconds) {
        if (seconds < 5) return en() ? 'just now' : 'الآن';
        const i = seconds < 60 ? 0 : seconds < 3600 ? 1 : 2, n = Math.max(1, Math.round(seconds / [1, 60, 3600][i]));
        if (en()) return `${n} ${['second', 'minute', 'hour'][i]}${n === 1 ? '' : 's'} ago`;
        const [one, two, few] = [['ثانية', 'ثانيتين', 'ثوانٍ'], ['دقيقة', 'دقيقتين', 'دقائق'], ['ساعة', 'ساعتين', 'ساعات']][i];
        return 'قبل ' + (n === 1 ? one : n === 2 ? two : `${n} ${n <= 10 ? few : one}`);
    }

    /** يحدّث كل عنصر عليه data-t أو data-if داخل root من الحالة التي يرسلها السيرفر */
    class LiveTrack {
        constructor(root) {
            this.root = root;
            this.url = root.dataset.track;
            this.first = root.dataset.status;
            const seed = root.querySelector('script[type="application/json"]');
            if (seed) this.apply(JSON.parse(seed.textContent));
            root.addEventListener('trk:free', () => this.show('center', true));
            this.q('[data-center]').forEach((b) => b.addEventListener('click', () => { this.map?.center(); this.show('center', false); }));
            document.addEventListener('visibilitychange', () => { if (! document.hidden) this.tick(); });
            new MutationObserver(() => this.state && this.paint()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
            setInterval(() => this.age(), 1000);
            this.tick();
        }

        q(sel) { return this.root.querySelectorAll(sel); }

        text(name, value) { this.q(`[data-t="${name}"]`).forEach((n) => { if (n.textContent !== value) n.textContent = value; }); }

        show(name, on) { this.q(`[data-if="${name}"]`).forEach((n) => { n.hidden = ! on; }); }

        async tick() {
            clearTimeout(this.timer);
            if (document.hidden || this.busy) return;
            this.busy = true;
            try {
                const res = await fetch(this.url, { cache: 'no-store', headers: { Accept: 'application/json' } });
                if (res.ok) { this.lost = false; this.apply(await res.json()); }
            } catch { this.lost = true; this.age(); }
            this.busy = false;
            const stage = this.state?.stage;
            if (stage === 'delivered' || stage === 'cancelled') return;
            this.timer = setTimeout(() => this.tick(), stage === 'coming' || stage === 'arrived' ? 4000 : 10000);
        }

        apply(state) {
            // «طلباتي»: مراحل الطلب مطبوعة بالصفحة، فتتجدد كلها عند انتقاله لمرحلة جديدة
            if (this.root.hasAttribute('data-reload') && state.status !== this.first) return void location.reload();
            if (this.state && this.state.stage !== state.stage) this.root.classList.add('is-moved');
            this.state = state;
            this.since = Date.now();
            this.root.dataset.stage = state.stage;
            this.paint();
            this.draw();
        }

        paint() {
            const s = this.state, lang = en() ? 'en' : 'ar';
            this.text('title', s.title[lang]);
            this.text('text', s.text[lang]);
            this.text('minutes', String(s.minutes ?? ''));
            this.text('unit', en() ? (s.minutes === 1 ? 'minute' : 'minutes') : (s.minutes >= 3 && s.minutes <= 10 ? 'دقائق' : 'دقيقة'));
            this.show('eta', s.minutes !== null);
            this.show('icon', s.minutes === null);
            this.show('courier', !! s.courier);
            this.show('due', s.due > 0);
            this.text('due', s.due.toLocaleString('en-US'));
            if (s.courier) {
                this.text('courier', s.courier.name);
                this.text('letter', [...s.courier.name][0] ?? '');
                this.q('[data-call]').forEach((a) => { a.href = 'tel:' + s.courier.phone; a.hidden = ! s.courier.phone; });
                this.q('[data-wa]').forEach((a) => { a.href = s.courier.whatsapp ?? '#'; a.hidden = ! s.courier.whatsapp; });
            }
            this.q('[data-step]').forEach((li) => li.classList.toggle('done', Number(li.dataset.step) <= s.step));
            this.q('[data-time]').forEach((n) => { n.textContent = s.times[n.dataset.time] ?? ''; });
            this.age();
        }

        age() {
            const s = this.state;
            if (! s) return;
            const seconds = s.age === null ? null : s.age + (Date.now() - this.since) / 1000;
            this.show('age', this.lost || seconds !== null);
            this.root.classList.toggle('is-old', this.lost || seconds > 45);
            this.text('age', this.lost ? (en() ? 'No connection, trying again' : 'انقطع الاتصال، نحاول من جديد')
                : seconds === null ? '' : (en() ? 'Updated ' : 'آخر تحديث ') + ago(seconds));
        }

        async draw() {
            const s = this.state, canvas = this.root.querySelector('[data-map]');
            const on = (s.stage === 'coming' || s.stage === 'arrived') && !! (s.at || s.to);
            const inside = this.root.hasAttribute('data-reload');
            const soon = ! inside && s.stage === 'waiting' && !! s.to;   // الخريطة تتجهّز من هلأ ورا المشهد، فتطلع جاهزة لما يبلّش
            this.root.classList.toggle('has-map', on);
            if (! on && this.map) this.map.forget();
            if (! (on || soon) || ! canvas) return;
            try {
                this.map ??= await (this.opening ??= HoneyMap.open(canvas, { drag: ! inside || ! matchMedia('(pointer: coarse)').matches, top: inside ? 92 : 128 }));
            } catch { this.opening = null; return void this.root.classList.remove('has-map'); }   // الخريطة ما تحمّلت: الكلام يكفي
            if (s.to) this.map.home(s.to);
            if (s.at) this.map.move({ lat: s.at.lat, lng: s.at.lng }, s.at.accuracy ?? 0);
        }
    }

    window.HoneyTrack = { HoneyMap, meters, ago };
    const boot = () => document.querySelectorAll('[data-track]').forEach((el) => (el._track ??= new LiveTrack(el)));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
