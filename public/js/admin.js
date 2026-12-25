/*
 * لوحة الإدارة: تنقّل سريع، تحديث حي، ورنّة الطلب الجديد.
 *
 *   data-live="name"   جزء من الصفحة يُستبدل وحده بنسخته الجديدة من السيرفر
 *   data-soft          رابط أو نموذج يعمل بدون إعادة تحميل الصفحة
 *   data-preview="url" نموذج إله حاسبة: كل تعديل يجدّد الجزء [data-preview-box] من ذلك الرابط
 *   data-fresh         نموذج إضافة يفرغ بعد الحفظ
 *   data-href          سطر كامل قابل للكبس
 *   data-dialog="url"  يفتح جزء dialog من ذلك الرابط كنافذة
 *
 * السيرفر يرسل صفحات عادية دائماً، فكل شيء يعمل أيضاً لو تعطّل هذا الملف.
 */
(() => {
    'use strict';
    const $ = (s, root = document) => root.querySelector(s);
    const $$ = (s, root = document) => [...root.querySelectorAll(s)];
    const body = document.body;
    const memory = {
        get: (k) => { try { return localStorage.getItem('admin.' + k); } catch { return null; } },
        set: (k, v) => { try { localStorage.setItem('admin.' + k, v); } catch { /* وضع خاص */ } },
    };

    // ===== استبدال أجزاء الصفحة =====
    // نص كل جزء كما أرسله السيرفر (Alpine يغيّر العناصر بعدها، فلا نقارن بها)
    const sent = new Map($$('[data-live]').map((el) => [el.dataset.live, el.innerHTML]));
    const fresh = new Set();   // طلبات وصلت والصفحة مفتوحة: تُضاء في القائمة
    let stamp = body.dataset.stamp;
    let loadedAt = Date.now();
    let working = 0;
    let turn = 0;

    // قائمة + تفاصيل: data-detail = اسم المتغيّر في الرابط الذي يفتح التفاصيل
    const hasDetail = (url) => new URL(url, location.href).searchParams.has($('.orders')?.dataset.detail);

    const inUse = (el) => {
        const active = document.activeElement;
        return el.dataset.dirty === '1' || (el.contains(active) && active.matches('input:not([type=checkbox]), select, textarea')) || !!$('details.hold[open]', el);
    };

    /** @return {boolean} false إذا بقي جزء لم يُستبدل لأن الأدمن يكتب فيه الآن */
    function swap(doc, force) {
        let complete = true;
        for (const el of $$('[data-live]')) {
            const next = $(`[data-live="${el.dataset.live}"]`, doc);
            if (!next || sent.get(el.dataset.live) === next.innerHTML) continue;
            if (!force && inUse(el)) { complete = false; continue; }
            const focused = el.contains(document.activeElement) ? document.activeElement.getAttribute('href') : null;
            sent.set(el.dataset.live, next.innerHTML);
            delete el.dataset.dirty;
            el.innerHTML = next.innerHTML;
            if (focused) $$('a[href]', el).find((a) => a.getAttribute('href') === focused)?.focus({ preventScroll: true });
        }
        if (complete) stamp = doc.body.dataset.stamp;
        loadedAt = Date.now();
        $('.orders')?.classList.toggle('has-order', hasDetail(location.href));
        light();
        window.dispatchEvent(new CustomEvent('admin:swapped'));
        return complete;
    }

    function light() {
        for (const id of fresh) $(`[data-row="${id}"]`)?.classList.add('is-fresh');
    }

    /** يجلب صفحة ويستبدل أجزاءها. push = خطوة جديدة في سجل المتصفح، force = حتى لو كان الأدمن يكتب */
    async function load(url, { push = false, force = false, post = null } = {}) {
        const mine = ++turn;
        const quiet = !push && !post && !force;
        if (!quiet) { working++; body.classList.add('is-working'); }
        try {
            const res = await fetch(url, { method: post ? 'POST' : 'GET', body: post, headers: { Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' } });
            const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
            if (res.status === 419 || !doc.body.dataset.page) {
                // انتهت الجلسة: نرجع لصفحة الدخول. أي خطأ آخر: رسالة، والصفحة تبقى كما هي
                if (res.status === 419 || res.redirected) { location.reload(); return; }
                throw new Error('HTTP ' + res.status);
            }
            if (mine !== turn && !post) return;   // سبقه طلب أحدث
            if (doc.body.dataset.page !== body.dataset.page) { location.href = res.url; return; }
            if ((push || post) && res.url !== location.href) history.pushState({}, '', res.url);
            swap(doc, !quiet);
            return true;
        } catch (error) {
            if (!quiet) say('ما مشي الحال. تأكد من الاتصال وجرّب كمان مرة.', true);
        } finally {
            if (!quiet && !--working) body.classList.remove('is-working');
        }
    }

    function say(text, bad = false) {
        const box = $('[data-live="notes"]');
        const note = document.createElement('div');
        note.className = 'note' + (bad ? ' bad' : '');
        note.setAttribute('role', bad ? 'alert' : 'status');
        note.textContent = text;
        box.replaceChildren(note);
        sent.set('notes', null);
    }

    // ===== الروابط والنماذج =====
    const narrow = window.matchMedia('(max-width: 999px)');
    async function go(url) {
        const before = scrollY;
        if (await load(url, { push: true }) && narrow.matches && $('.orders')) {
            const opened = hasDetail(url);
            if (opened) go.back = before;
            window.scrollTo({ top: opened ? 0 : go.back ?? 0 });
        }
    }

    document.addEventListener('click', (e) => {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const opener = e.target.closest('[data-dialog]');
        if (opener) return void openDialog(opener);
        if (e.target.closest('[data-close]') || e.target.id === 'dialog') {
            if ($('#dialog').open) $('#dialog').close(); else if (e.target.closest('[data-close]')) history.back();
            return;
        }
        const copy = e.target.closest('[data-copy]');
        if (copy) return void navigator.clipboard?.writeText(copy.dataset.copy).then(() => { const was = copy.textContent; copy.textContent = 'انتسخ'; setTimeout(() => (copy.textContent = was), 1500); });
        const link = e.target.closest('a[data-soft]');
        if (link) { e.preventDefault(); return void go(link.href); }
        const row = e.target.closest('[data-href]');
        if (row && !e.target.closest('a, button, input, label, select') && !String(getSelection())) go(row.dataset.href);
    });

    // خانة التحديد: كامل الخلية تعمل، فلا يُفتح الطلب بالغلط
    document.addEventListener('click', (e) => {
        const cell = e.target.closest('td.tick');
        if (cell && e.target === cell) { e.stopPropagation(); $('input', cell).click(); }
    }, true);

    // خانات الأرقام تقبل ٠-٩ أيضاً وتحوّلها فوراً (قبل أن يقرأها Alpine)
    document.addEventListener('input', (e) => {
        const box = e.target;
        if (!box.matches('[data-num]')) return;
        const clean = box.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[^0-9.]/g, '');
        if (clean !== box.value) box.value = clean;
    }, true);

    // نموذج فيه تعديل لم يُحفظ (data-keep): التحديث الحي لا يمسحه
    document.addEventListener('input', (e) => {
        const region = e.target.closest('form[data-keep]')?.closest('[data-live]');
        if (region) region.dataset.dirty = '1';
    });

    // حاسبة حية: السيرفر يحسب، فالأرقام هي نفسها التي ستُحفظ
    const preview = { timer: 0, turn: 0 };
    function calculate(form) {
        clearTimeout(preview.timer);
        preview.timer = setTimeout(async () => {
            const mine = ++preview.turn, box = $('[data-preview-box]', form), data = new FormData(form);
            data.delete('_token');
            box.classList.add('is-old');
            try {
                const res = await fetch(`${form.dataset.preview}?${new URLSearchParams(data)}`, { headers: { Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' } });
                if (res.ok && mine === preview.turn) box.innerHTML = await res.text();
            } catch { /* التعديل الجاي بيعيد المحاولة */ }
            if (mine === preview.turn) box.classList.remove('is-old');
        }, 220);
    }
    for (const type of ['input', 'change']) document.addEventListener(type, (e) => {
        const form = e.target.closest('form[data-preview]');
        if (form && !e.target.closest('[data-preview-box]')) calculate(form);
    });
    document.addEventListener('alpine:initialized', () => $$('form[data-preview]').forEach(calculate));

    document.addEventListener('submit', async (e) => {
        const form = e.target.closest('form[data-soft]');
        if (!form || e.defaultPrevented) return;
        e.preventDefault();
        const data = new FormData(form, e.submitter);
        const target = form.getAttribute('action');   // form.action يرجّع الحقل نفسه إذا كان في النموذج حقل اسمه action
        if (form.method === 'get') {
            const url = new URL(target, location.href);
            for (const [k, v] of data) if (String(v).trim() !== '') url.searchParams.set(k, v);
            if (url.pathname !== location.pathname) { location.href = url; return; }
            return void go(url.href);
        }
        if (form.dataset.sending) return;   // كبستين ورا بعض = عملية واحدة
        form.dataset.sending = '1';
        $$('button', form).forEach((b) => (b.disabled = true));
        const ok = await load(target, { post: data });
        delete form.dataset.sending;
        $$('button', form).forEach((b) => (b.disabled = false));
        if ($('#dialog').open) $('#dialog').close();   // حتى عند الفشل، فالرسالة تظهر خلف النافذة
        if (!ok) return;
        window.dispatchEvent(new CustomEvent('admin:done'));
        if (form.matches('[data-fresh]') && !$('[data-live="notes"] .bad')) {   // نموذج إضافة: يفرغ وينطوي بعد النجاح
            form.reset();
            form.closest('details')?.removeAttribute('open');
        }
        if (form.closest('.bulk, dialog')) window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('popstate', () => load(location.href, { force: true }));

    async function openDialog(opener) {
        const dialog = $('#dialog');
        opener.disabled = true;
        try {
            const res = await fetch(opener.dataset.dialog, { headers: { Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' } });
            const part = $('[data-live="dialog"]', new DOMParser().parseFromString(await res.text(), 'text/html'));
            if (!part) { location.href = opener.dataset.dialog; return; }
            dialog.innerHTML = part.innerHTML;
            dialog.showModal();
        } catch {
            say('ما مشي الحال. تأكد من الاتصال وجرّب كمان مرة.', true);
        } finally {
            opener.disabled = false;
        }
    }

    // ===== الرنّة =====
    const bell = $('#bell');
    let sound = memory.get('bell') !== 'off';
    let audio = null;
    let owed = 0;   // رنّة منعها المتصفح (قبل أول كبسة بالصفحة): تُعزف عند أول كبسة إن كانت قريبة

    function strike(at, note) {
        // ضربة جرس: نغمة أساسية مع توافقيات الجرس النحاسي، وكل واحدة تخفت أسرع
        [[1, .32, 1.7], [2.76, .14, .9], [5.4, .06, .45]].forEach(([ratio, loud, length]) => {
            const tone = audio.createOscillator(), level = audio.createGain();
            tone.frequency.value = note * ratio;
            level.gain.setValueAtTime(.0001, at);
            level.gain.exponentialRampToValueAtTime(loud, at + .008);
            level.gain.exponentialRampToValueAtTime(.0001, at + length);
            tone.connect(level).connect(audio.destination);
            tone.start(at);
            tone.stop(at + length + .05);
        });
    }

    async function ring() {
        if (!sound) return;
        try {
            audio ??= new (window.AudioContext || window.webkitAudioContext)();
            if (audio.state === 'suspended') await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 300))]);
        } catch { return; }
        if (audio.state !== 'running') { owed = Date.now(); drawBell(); return; }
        owed = 0;
        const now = audio.currentTime + .03;
        [0, 1.05].forEach((round) => [1046.5, 1318.5, 1568].forEach((note, i) => strike(now + round + i * .17, note)));
        window.dispatchEvent(new CustomEvent('admin:rang'));
        drawBell();
    }

    function drawBell() {
        bell.setAttribute('aria-pressed', sound);
        bell.classList.toggle('is-off', !sound);
        bell.classList.toggle('is-owed', sound && owed > 0);
        $('#bell-text').textContent = !sound ? 'الرنّة مطفية' : owed ? 'اكبس لتشتغل الرنّة' : 'الرنّة شغّالة';
    }

    bell.addEventListener('click', () => {
        if (owed) { ring(); return; }
        sound = !sound;
        memory.set('bell', sound ? 'on' : 'off');
        drawBell();
        if (sound) {
            ring();
            if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
        }
    });
    document.addEventListener('pointerdown', () => { if (owed && Date.now() - owed < 60000 && !bell.matches(':hover')) ring(); });
    drawBell();

    // ===== التحديث الحي =====
    const EVERY = 4000;
    const page = +body.dataset.newest;
    const title = document.title;
    let last = Math.min(+(memory.get('last') ?? page), page);
    let unseen = 0;
    let asking = false;
    if (memory.get('last') === null || +memory.get('last') > page) memory.set('last', page);

    async function ask() {
        if (asking || working) return;
        asking = true;
        try {
            const res = await fetch(`${body.dataset.liveUrl}?since=${last}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
            if (res.status === 401 || res.status === 403) { location.reload(); return; }
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const now = await res.json();
            body.classList.remove('is-offline');
            if (now.newest > last) {
                last = now.newest;
                if (now.count) arrived(now);
                else memory.set('last', last);
            }
            // الأوقات ("منذ دقيقة") تتجدد كل دقيقة حتى لو لم يتغيّر شيء
            if (now.stamp !== stamp || Date.now() - loadedAt > 60000) await load(location.href);
        } catch {
            body.classList.add('is-offline');
        } finally {
            asking = false;
        }
    }

    function arrived(now) {
        now.orders.forEach((o) => fresh.add(o.id));
        // لوحتان مفتوحتان = رنّة واحدة: أول واحدة تسجّل الرقم هي التي ترن
        const first = now.newest > +(memory.get('last') ?? 0);
        memory.set('last', now.newest);
        if (first) ring();
        show(now);
        if (document.hidden) {
            document.title = `(${unseen += now.count}) طلب جديد`;
            if (first && 'Notification' in window && Notification.permission === 'granted') {
                const o = now.orders[0];
                const n = new Notification(now.count > 1 ? `وصل ${now.count} طلبات جديدة` : `طلب جديد #${o.id}`, { body: `${o.name}، ${o.city}، ${o.total} ليرة`, icon: '/favicon-192.png', tag: 'order', dir: 'rtl', lang: 'ar' });
                n.onclick = () => { window.focus(); go(o.url); n.close(); };
            }
        }
    }

    function show(now) {
        const box = $('#arrivals');
        const list = now.count > now.orders.length ? [{ many: now.count, url: now.orders[0].url }] : now.orders;
        for (const o of list) {
            const card = document.createElement('div');
            card.className = 'arrival';
            const text = document.createElement('p');
            const head = document.createElement('strong');
            head.textContent = o.many ? `وصل ${o.many} طلب جديد` : `طلب جديد #${o.id}`;
            const more = document.createElement('span');
            more.textContent = o.many ? 'وإنت بعيد عن اللوحة' : `${o.name}، ${o.city}، ${o.total} ليرة`;
            text.append(head, more);
            const open = document.createElement('a');
            open.className = 'btn';
            open.href = o.url;
            open.textContent = 'افتحه';
            if (o.many) { open.textContent = 'شوفهم'; open.href = o.url.split('?')[0] + '?status=pending'; }
            if (body.dataset.page === 'admin.orders') open.dataset.soft = '';
            open.addEventListener('click', () => card.remove());
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'arrival-close';
            close.setAttribute('aria-label', 'إخفاء');
            close.textContent = '×';
            close.addEventListener('click', () => card.remove());
            card.append(text, open, close);
            box.prepend(card);
        }
        [...box.children].slice(3).forEach((card) => card.remove());
    }

    // المتصفح يبطّئ مؤقتات التبويب المخفي، ومؤقت الـ Worker لا: الرنّة تصل واللوحة ورا
    try {
        const clock = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${EVERY})`], { type: 'text/javascript' })));
        clock.onmessage = ask;
    } catch {
        setInterval(ask, EVERY);
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        unseen = 0;
        document.title = title;
        ask();
    });
    ask();

    // ===== صفحة الطلبات: التحديد والعمل الجماعي =====
    document.addEventListener('alpine:init', () => {
        window.Alpine.data('ordersPage', () => ({
            picked: [],
            turn: 0,   // يتغيّر بعد كل استبدال، فتُقرأ حالات الأسطر من جديد
            init() {
                window.addEventListener('admin:swapped', () => {
                    const here = this.ids();
                    this.picked = this.picked.filter((id) => here.includes(id));
                    this.turn++;
                });
                window.addEventListener('admin:done', () => { this.picked = []; });
            },
            ids: () => $$('.table [data-row]').map((row) => row.dataset.row),
            fit(status) {
                this.turn;
                return this.picked.filter((id) => $(`.table [data-row="${id}"]`)?.dataset.status === status);
            },
            allPicked() {
                this.turn;
                return this.picked.length > 0 && this.ids().every((id) => this.picked.includes(id));
            },
            pickAll(on) { this.picked = on ? this.ids() : []; },
            say: (n) => (n === 1 ? 'محدّد طلب واحد' : n === 2 ? 'محدّد طلبين' : `محدّد ${n} ${n <= 10 ? 'طلبات' : 'طلب'}`),
        }));
    });
})();
