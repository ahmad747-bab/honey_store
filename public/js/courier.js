/*
 * صفحة المندوب: الأزرار ومشاركة الموقع.
 * لا إعادة تحميل أبداً أثناء العمل (تحميل الصفحة يوقف الـ GPS): السيرفر يرجّع البطاقات HTML ونبدّلها مكانها.
 */
(() => {
    const { HoneyMap, meters, ago } = window.HoneyTrack;
    const $ = (sel, root = document) => root.querySelector(sel);
    const base = document.body.dataset.base;
    const list = $('#orders'), bar = $('#live'), notes = $('#notes');
    let { stamp, live, ids } = JSON.parse($('#state').textContent);

    // ===== الكلام مع السيرفر =====

    async function call(path, body) {
        const res = await fetch(base + path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
        if (! res.ok) throw Object.assign(new Error('refused'), { status: res.status });
        return res.json();
    }

    function apply(state) {
        const was = live?.id;
        ({ stamp, live } = state);
        if (state.html !== undefined) {
            const fresh = state.ids.filter((id) => ! ids.includes(id));
            ids = state.ids;
            list.innerHTML = state.html;
            list.querySelectorAll('.go-card').forEach((c) => c.classList.toggle('is-fresh', fresh.includes(Number(c.dataset.order))));
            if (fresh.length) { say(fresh.length === 1 ? `إجاك طلب جديد رقم ${fresh[0]}` : `إجاك ${fresh.length} طلبات جديدة`); navigator.vibrate?.([120, 60, 120]); }
        }
        if (live?.id !== was) { sent = null; sentAt = 0; }
        if (live) watchOn(); else watchOff();
        draw();
        away();
        status();
    }

    let turn = 0;   // جواب قديم وصل بعد كبسة جديدة: لا نرجّع الصفحة لورا

    async function refresh() {
        const mine = ++turn;
        try {
            const state = await call(`/state?stamp=${stamp}`);
            if (mine === turn) apply(state);
            offline = false;
        } catch (e) {
            if (e.status === 404) return void gone();
            offline = true; status();
        }
    }

    function gone() {
        watchOff();
        clearInterval(poll);
        live = null; bar.hidden = true;
        list.innerHTML = '<section class="card empty"><p>هالرابط توقف. احكي مع المتجر ليبعتلك رابط جديد.</p></section>';
    }

    function say(text, bad = false) {
        const n = document.createElement('div');
        n.className = 'note' + (bad ? ' bad' : '');
        n.setAttribute('role', bad ? 'alert' : 'status');
        n.textContent = text;
        notes.replaceChildren(n);
        clearTimeout(say.timer);
        say.timer = setTimeout(() => n.remove(), 6000);
    }

    // ===== الأزرار =====

    const DONE = {
        start: (d) => d.share ? `الموقع شغّال، و${d.first} بيشوفك عالخريطة` : 'تسجّل إنك بلّشت، بس بلا خريطة',
        stop: () => 'وقفت مشاركة الموقع',
        arrived: (d) => `وصل خبر لـ${d.first} إنك عالعنوان`,
        failed: () => 'وصل خبر للمتجر، ورح يرد عليك',
        delivered: (d) => `تسلّم الطلب رقم ${d.order}، يعطيك العافية`,
    };

    async function step(name, data, button) {
        if (step.busy) return;
        step.busy = true;
        turn++;
        button?.classList.add('is-busy');
        try {
            apply(await call(`/${data.id}/${name}`, { share: !! data.share, reason: data.reason, note: data.note }));
            say(DONE[name](data));
            if (name === 'delivered') window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e) {
            say(e.status ? 'الطلب تغيّر من المتجر قبل لحظة. شوف حالته هلأ.' : 'النت مقطوع. جرّب كمان مرة.', true);
            if (e.status) await refresh();
        }
        button?.classList.remove('is-busy');
        step.busy = false;
    }

    /** ok = مسموح، denied = مسكّر، insecure = الرابط مو https. ضعف الإشارة لا يمنع البداية */
    function permission() {
        if (! window.isSecureContext || ! navigator.geolocation) return Promise.resolve('insecure');
        return new Promise((resolve) => navigator.geolocation.getCurrentPosition((p) => { last = p; resolve('ok'); }, (e) => resolve(e.code === 1 ? 'denied' : 'ok'), { enableHighAccuracy: true, timeout: 9000, maximumAge: 10000 }));
    }

    async function start(data, button) {
        button?.classList.add('is-busy');
        const answer = await permission();
        button?.classList.remove('is-busy');
        if (answer === 'ok') return step('start', { ...data, share: true }, button);
        const box = $('#gps');
        box.dataset.why = answer;
        box.pending = data;
        box.showModal();
    }

    document.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (! button) { if (e.target.matches('dialog')) e.target.close(); return; }
        if (button.matches('[data-close]')) return void button.closest('dialog').close();
        const card = button.closest('.go-card');
        const data = card && { id: card.dataset.id, order: card.dataset.order, first: card.dataset.first };
        const name = button.dataset.step;
        if (name === 'start') return void start(data, button);
        if (name === 'arrived') return void step('arrived', data, button);
        if (name === 'stop') return void step('stop', { id: live.id }, button);
        if (name === 'ask') {
            const box = $('#give');
            box.pending = data;
            box.dataset.due = card.dataset.due;
            box.querySelectorAll('[data-name]').forEach((n) => { n.textContent = card.dataset.name; });
            $('[data-sum]', box).textContent = Number(card.dataset.due).toLocaleString('en-US');
            return void box.showModal();
        }
        if (name === 'give') { const box = $('#give'); box.close(); return void step('delivered', box.pending); }
        if (name === 'miss') {
            const box = $('#miss');
            box.pending = data;
            $('form', box).reset();
            $('[data-name]', box).textContent = card.dataset.first;
            return void box.showModal();
        }
        if (name === 'fail') {
            const box = $('#miss'), form = $('form', box);
            if (! form.reportValidity()) return;
            box.close();
            return void step('failed', { ...box.pending, reason: form.elements.reason.value, note: form.elements.note.value.trim() });
        }
        if (name === 'retry') { const box = $('#gps'); box.close(); return void start(box.pending); }
        if (name === 'blind') { const box = $('#gps'); box.close(); return void step('start', { ...box.pending, share: false }); }
        if (name === 'allow') return void permission().then((a) => { if (a === 'ok') { denied = false; watchOff(); watchOn(); status(); } else { $('#gps').dataset.why = a; $('#gps').pending = { id: live.id, first: live.name }; $('#gps').showModal(); } });
        if (name === 'center') map?.center();
    });

    // ===== الموقع =====

    const GAP = 4000, STILL = 25000;   // أقل فاصل بين إرسالين، ونبضة وهو واقف حتى يعرف الزبون إنه معنا
    let watch = null, last = null, sent = null, sentAt = 0, sending = false, offline = false, denied = false, lock = null, map = null, mapEl = null;

    const point = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude });

    function watchOn() {
        if (watch !== null || ! navigator.geolocation) return;
        watch = navigator.geolocation.watchPosition(fix, (e) => { denied = e.code === 1; status(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
        awake();
    }

    function watchOff() {
        if (watch !== null) navigator.geolocation.clearWatch(watch);
        watch = null;
        lock?.release().catch(() => {});
        lock = null;
    }

    /** الشاشة تضل مضوّية وهو ماشي: انطفاؤها يوقف الموقع */
    async function awake() {
        try { if (! lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* البطارية ضعيفة أو المتصفح قديم */ }
    }

    function fix(p) {
        last = p; denied = false;
        draw(); away(); send(); status();
    }

    async function send(force = false) {
        if (! live || ! last || sending) return;
        const now = Date.now(), at = point(last);
        if (! force && (now - sentAt < GAP || (sent && meters(sent, at) < 8 && now - sentAt < STILL))) return;
        sending = true;
        try {
            await call(`/${live.id}/location`, { ...at, accuracy: last.coords.accuracy ?? null });
            sent = at; sentAt = Date.now(); offline = false;
        } catch (e) { if (e.status) await refresh(); else offline = true; }
        sending = false;
        status();
    }

    // نبضة: متصفح الموبايل لا يعطي موقعاً جديداً والمندوب واقف
    setInterval(() => {
        if (! live || document.hidden) return;
        if (Date.now() - sentAt > STILL && watch !== null) navigator.geolocation.getCurrentPosition(fix, () => {}, { enableHighAccuracy: true, maximumAge: 15000, timeout: 12000 });
        else send();
        status();
    }, 5000);
    setInterval(status, 1000);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        refresh();
        if (live) { awake(); navigator.geolocation?.getCurrentPosition((p) => { last = p; draw(); send(true); }, () => {}, { enableHighAccuracy: true, timeout: 12000 }); }
    });

    // ===== العرض =====

    /** الشريط السفلي: هل موقعه عم يوصل للزبون هلأ؟ */
    function status() {
        bar.hidden = ! live;
        document.body.classList.toggle('is-live', !! live);
        if (! live) return;
        const secs = sentAt ? (Date.now() - sentAt) / 1000 : null;
        const [kind, head, text] = denied ? ['bad', 'الموقع مسكّر', `${live.name} ما عم يشوفك عالخريطة`]
            : offline ? ['wait', 'النت مقطوع', 'عم نجرب من جديد، خليك مكمّل']
            : secs === null ? ['wait', 'عم نحدد موقعك', 'إذا طوّلت، اطلع لمكان مكشوف']
            : last?.coords.accuracy > 300 ? ['wait', 'موقعك تقريبي', 'شغّل الموقع الدقيق من إعدادات الجوال']
            : ['on', `${live.name} بيشوفك عالخريطة`, `آخر إرسال ${ago(secs)}`];
        bar.dataset.kind = kind;
        $('b', bar).textContent = head;
        $('small', bar).textContent = text;
        $('[data-step="allow"]', bar).hidden = kind !== 'bad';
        $('[data-step="stop"]', bar).hidden = kind === 'bad';
    }

    /** خريطة واحدة تنتقل لبطاقة الزبون الذي يتوجه إليه، فلا تنعاد من الصفر مع كل تحديث */
    async function draw() {
        const slot = $('[data-map-slot]');
        if (! slot || ! live || ! (live.to || last)) return;
        if (! mapEl) { mapEl = document.createElement('div'); mapEl.className = 'trk-canvas'; }
        if (mapEl.parentNode !== slot) slot.prepend(mapEl);
        slot.hidden = false;
        try { map ??= await (draw.opening ??= HoneyMap.open(mapEl)); } catch { slot.hidden = true; draw.opening = null; return; }
        if (live?.to) map.home(live.to);
        if (last) map.move(point(last), last.coords.accuracy ?? 0);
    }

    function away() {
        if (! last) return;
        list.querySelectorAll('.go-card[data-lat]').forEach((card) => {
            const m = meters(point(last), { lat: Number(card.dataset.lat), lng: Number(card.dataset.lng) });
            $('[data-away]', card).textContent = m < 950 ? `بيبعد ${Math.max(10, Math.round(m / 10) * 10)} متر` : `بيبعد ${(m / 1000).toFixed(1)} كم`;
        });
    }

    const poll = setInterval(() => { if (! document.hidden && ! step.busy) refresh(); }, 8000);
    if (live) { watchOn(); draw(); }
    status();
})();
