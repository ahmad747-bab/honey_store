/*
 * لوحة الإدارة: تنقّل سريع، تحديث حي، والتنبيهات (الجرس والرنّة).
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
    const shelf = {};   // بديل الذاكرة إذا منعها المتصفح
    const memory = {
        get: (k) => { try { return localStorage.getItem('admin.' + k); } catch { return shelf[k] ?? null; } },
        set: (k, v) => { try { localStorage.setItem('admin.' + k, v); } catch { shelf[k] = String(v); } },
    };

    // ===== استبدال أجزاء الصفحة =====
    // نص كل جزء كما أرسله السيرفر (Alpine يغيّر العناصر بعدها، فلا نقارن بها)
    const sent = new Map($$('[data-live]').map((el) => [el.dataset.live, el.innerHTML]));
    const fresh = new Set();   // وصلت والصفحة مفتوحة: يُضاء سطرها في القائمة ثواني. مثل order=76
    let stamp = body.dataset.stamp;
    let loadedAt = Date.now();
    let working = 0;
    let turn = 0;

    // قائمة + تفاصيل: data-detail = اسم المتغيّر في الرابط الذي يفتح التفاصيل
    const hasDetail = (url) => new URL(url, location.href).searchParams.has($('.orders')?.dataset.detail);

    /** هل يُفتح هذا الرابط مكانه في الصفحة الحالية، بلا إعادة تحميل؟ */
    const isHere = (url) => new URL(url, location.href).pathname === location.pathname && hasDetail(url);

    /** هل تفاصيل هذا الرابط هي المفتوحة الآن؟ */
    const isOpen = (url) => {
        const id = (u) => new URL(u, location.href).searchParams.get($('.orders')?.dataset.detail);
        return isHere(url) && id(url) === id(location.href);
    };

    const inUse = (el) => {
        const active = document.activeElement;
        return el.dataset.dirty === '1' || (el.contains(active) && active.matches('input:not([type=checkbox]), select, textarea')) || !!$('details.hold[open]', el);
    };

    /** @return {boolean} false إذا بقي جزء لم يُستبدل لأن الأدمن يكتب فيه الآن */
    function swap(doc, force) {
        let complete = true;
        const before = figures();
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
        carry(before);
        if (force) visited();
        hear();
        light();
        window.dispatchEvent(new CustomEvent('admin:swapped'));
        return complete;
    }

    // ===== أرقام تعدّ (data-roll) وأشرطة تطول (data-level): من القيمة القديمة للجديدة =====
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const value = (el) => +el.textContent.replace(/,/g, '');
    const figures = () => new Map([...$$('[data-roll]').map((el) => [el.dataset.roll, value(el)]), ...$$('[data-level]').map((el) => [el.dataset.level, el.style.getPropertyValue('--part')])]);

    function roll(el, from) {
        const text = el.textContent, to = value(el), start = performance.now();
        if (still || document.hidden || from === to) return;
        requestAnimationFrame(function step(now) {
            const t = Math.min(1, Math.max(0, now - start) / 900);
            el.textContent = t < 1 ? Math.round(from + (to - from) * (1 - (1 - t) ** 4)).toLocaleString('en-US') : text;   // آخر خطوة = نص السيرفر نفسه
            if (t < 1 && el.isConnected) requestAnimationFrame(step);
        });
    }

    function carry(before) {
        for (const el of $$('[data-roll]')) {
            const from = before.get(el.dataset.roll);
            if (from === undefined || from === value(el)) continue;
            roll(el, from);
            el.classList.add('is-pop');
        }
        for (const el of $$('[data-level]')) {
            const from = before.get(el.dataset.level), to = el.style.getPropertyValue('--part');
            if (from === undefined || from === to) continue;
            el.style.setProperty('--part', from);
            void el.offsetHeight;
            el.style.setProperty('--part', to);
        }
    }
    $$('[data-roll]').forEach((el) => roll(el, 0));
    setTimeout(() => body.classList.remove('is-entering'), 1800);

    const bee = (className) => {
        const el = document.createElement('i');
        el.className = className;
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = '<svg><use href="#bee-symbol"/></svg>';
        return el;
    };

    /** عملية نجحت: نحلة تطير من الزر لرسالة النجاح */
    function celebrate(from) {
        const note = $('[data-live="notes"] .note:not(.bad)');
        if (still || !note || !from?.width) return;
        const to = note.getBoundingClientRect(), el = bee('courier-bee');
        const x = from.left + from.width / 2 - 20, y = from.top + from.height / 2 - 16, dx = to.right - 56 - x, dy = Math.max(-60, to.top) - y;
        const face = dx > 0 ? 'scaleX(-1)' : 'scaleX(1)';   // رأسها لقدّام
        Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
        body.append(el);
        el.animate([
            { transform: `translate(0, 0) scale(.3) ${face}`, opacity: 0 },
            { transform: `translate(${dx * .1}px, -46px) scale(1.15) rotate(-8deg) ${face}`, opacity: 1, offset: .22 },
            { transform: `translate(${dx * .6}px, ${dy * .45 - 60}px) scale(1) rotate(6deg) ${face}`, opacity: 1, offset: .62 },
            { transform: `translate(${dx}px, ${dy}px) scale(.5) ${face}`, opacity: 0 },
        ], { duration: 1300, easing: 'cubic-bezier(.4, 0, .3, 1)' }).onfinish = () => el.remove();
    }

    function light() {
        const here = body.dataset.page === 'admin.home' ? 'order' : $('.orders')?.dataset.detail;   // الرئيسية فيها آخر الطلبات
        for (const row of fresh) {
            const [name, id] = row.split('=');
            if (name === here) $(`[data-row="${id}"]`)?.classList.add('is-fresh');
        }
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
        lift();
    }

    /** النتيجة تبقى قدام العين كم ثانية ولو كانت الصفحة نازلة لتحت */
    let lifted;
    function lift() {
        const box = $('[data-live="notes"]');
        box.classList.add('is-up');
        clearTimeout(lifted);
        lifted = setTimeout(() => box.classList.remove('is-up'), 6000);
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
        if (copy && !navigator.clipboard) return void window.prompt('انسخه من هون:', copy.dataset.copy);   // النسخ التلقائي بده https
        if (copy) return void navigator.clipboard.writeText(copy.dataset.copy).then(() => { const was = copy.textContent; copy.textContent = 'انتسخ'; setTimeout(() => (copy.textContent = was), 1500); });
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
        const button = e.submitter?.getBoundingClientRect();
        $$('button', form).forEach((b) => (b.disabled = true));
        const ok = await load(target, { post: data });
        delete form.dataset.sending;
        $$('button', form).forEach((b) => (b.disabled = false));
        if ($('#dialog').open) $('#dialog').close();   // حتى عند الفشل، فالرسالة تظهر خلف النافذة
        if (!ok) return;
        window.dispatchEvent(new CustomEvent('admin:done'));
        lift();
        celebrate(button);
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
    const bell = $('#bell'), news = $('#news'), switcher = $('#sound'), outsider = $('notify-me', news);
    let sound = memory.get('bell') !== 'off';
    let audio = null;
    // رنّة منعها المتصفح (قبل أول كبسة بالصفحة): تُعزف عند أول كبسة قريبة، ولو صارت الكبسة على رابط وانفتحت صفحة تانية
    let owed = JSON.parse(memory.get('owed') || 'null');
    const owe = (what) => { owed = what; memory.set('owed', what ? JSON.stringify(what) : ''); };
    const LOUDNESS = ['order', 'other', 'soft'];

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

    /** الطلب الجديد: ثلاث نغمات مرتين. ما ينتظر جواباً غيره: نغمتين. حركة المندوب: نغمتين واطيات، فتعرف الفرق من الصوت */
    async function ring(tone, since = Date.now()) {
        bell.classList.remove('is-ringing');
        void bell.offsetWidth;
        bell.classList.add('is-ringing');
        if (!sound) return;
        owed = null;
        try {
            if (!audio) {
                audio = new (window.AudioContext || window.webkitAudioContext)();
                audio.onstatechange = () => { if (audio.state === 'running' && owed) payOwed(); };   // الجهاز بطيء والصوت اشتغل متأخر
            }
            if (audio.state === 'suspended') await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 300))]);
        } catch { return; }
        if (audio.state !== 'running') { owe({ at: since, tone }); drawBell(); return 'blocked'; }
        setTimeout(() => owe(owed), 1500);   // إذا انفتحت صفحة تانية قبل ما تخلص الرنّة، بتكمّل هونيك
        const now = audio.currentTime + .03;
        if (tone === 'order') [0, 1.05].forEach((round) => [1046.5, 1318.5, 1568].forEach((note, i) => strike(now + round + i * .17, note)));
        else (tone === 'soft' ? [587.3, 880] : [1318.5, 987.8]).forEach((note, i) => strike(now + i * .28, note));
        window.dispatchEvent(new CustomEvent('admin:rang', { detail: tone }));
        drawBell();
    }

    function drawBell() {
        bell.classList.toggle('is-off', !sound);
        bell.classList.toggle('is-owed', sound && !!owed);
        $('#bell-text').textContent = !sound ? 'التنبيهات بلا رنّة' : owed ? 'اكبس لتسمع الرنّة' : 'التنبيهات';
        switcher.setAttribute('aria-pressed', sound);
        switcher.textContent = sound ? 'الرنّة شغّالة' : 'الرنّة مطفية';
    }

    switcher.addEventListener('click', () => {
        sound = !sound;
        memory.set('bell', sound ? 'on' : 'off');
        drawBell();
        if (sound) ring('order');   // عيّنة ليتأكد من الصوت
    });
    document.addEventListener('pointerdown', () => { if (audio?.state === 'suspended') audio.resume().catch(() => {}); payOwed(); });
    function payOwed() { if (owed && Date.now() - owed.at < 60000) ring(owed.tone, owed.at); else if (owed) { owe(null); drawBell(); } }

    // ===== قائمة التنبيهات =====
    const read = new Set();
    const waiting = () => $$('.is-new', news);

    function toggleNews(open) {
        news.hidden = !open;
        bell.setAttribute('aria-expanded', open);
        if (open) { $('.news-list', news).scrollTop = 0; $('#arrivals').replaceChildren(); settle(); }
    }
    bell.addEventListener('click', () => toggleNews(news.hidden));
    document.addEventListener('pointerdown', (e) => { if (!news.hidden && !e.target.closest('.bell-box, .arrivals')) toggleNews(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !news.hidden) { toggleNews(false); bell.focus(); } });
    news.addEventListener('click', (e) => {
        const item = e.target.closest('[data-key]');
        if (!item || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        toggleNews(false);
        if (isHere(item.href)) { e.preventDefault(); go(item.href); }
    });

    /** العدد على الجرس. القائمة المفتوحة قدامه = شافها كلها */
    function settle() {
        for (const item of waiting()) if (read.has(item.dataset.key)) item.classList.replace('is-new', 'was-new');
        if (!news.hidden && !document.hidden) markRead(waiting());
        const count = waiting().length, badge = $('#bell-count');
        badge.textContent = count;
        badge.hidden = !count;
    }

    function markRead(items) {
        if (!items.length) return;
        const data = new FormData();
        data.append('_token', $('meta[name=csrf-token]').content);
        for (const item of items) {
            read.add(item.dataset.key);
            data.append('keys[]', item.dataset.key);
            item.classList.replace('is-new', 'was-new');
        }
        fetch(news.dataset.read, { method: 'POST', body: data, headers: { Accept: 'application/json' }, keepalive: true }).catch(() => {});
    }

    /** الأدمن فتح صفحة بنفسه: تنبيهها صار مقروءاً وبطاقتها لا تلزم */
    function visited() {
        markRead(waiting().filter((item) => isOpen(item.href)));
        $$('#arrivals .arrival').filter((card) => $('a', card) && isOpen($('a', card).href)).forEach((card) => card.remove());
    }

    // كل سطر يرن مرة واحدة على هذا المتصفح
    const title = document.title;
    let unseen = 0;
    const remembered = () => JSON.parse(memory.get('news') ?? 'null');
    const told = new Set(remembered() ?? []);

    function hear() {
        settle();
        const before = remembered();
        const items = $$('[data-key]', news).filter((item) => !told.has(item.dataset.key));
        if (items.length || !before) {
            items.reverse().forEach((item) => told.add(item.dataset.key));   // الأقدم أولاً
            memory.set('news', JSON.stringify([...told].slice(-200)));
        }
        const loud = items.filter((item) => 'ring' in item.dataset);
        if (!before || !loud.length) return;   // أول فتح للوحة على هذا المتصفح: القديم ليس خبراً

        const cards = loud.map((item) => ({ key: item.dataset.key, head: $('strong', item).textContent, more: $('small', item).textContent, url: item.href }));
        for (const { url } of cards) {
            const row = new URL(url).search.slice(1);
            fresh.add(row);
            setTimeout(() => fresh.delete(row), 8000);
        }
        // لوحتان مفتوحتان = رنّة واحدة: أول واحدة تسجّل التنبيه هي التي ترن
        const first = cards.some((card) => !before.includes(card.key));
        const many = cards.length > 3 && { head: `وصلك ${cards.length} ${cards.length > 10 ? 'تنبيه جديد' : 'تنبيهات جديدة'}`, more: 'كلها مكتوبة عند الجرس' };
        (many ? [many] : cards).forEach(show);
        if (document.hidden) {
            unseen += cards.length;
            document.title = `(${unseen}) ${(many || cards.at(-1)).head}`;
        }
        // المتصفح منع صوت الصفحة (ما انكبس عليها شي بعد): إشعار ويندوز بيرن بدالها
        if (first) ring(LOUDNESS.find((tone) => loud.some((item) => item.dataset.ring === tone))).then((blocked) => { if (blocked || document.hidden) outside(many || cards.at(-1)); });
    }

    // كبس على إشعار السيرفر واللوحة مفتوحة
    navigator.serviceWorker?.addEventListener('message', ({ data }) => { if (data?.visit) { if (isHere(data.visit)) go(data.visit); else location.href = data.visit; } });

    /** إشعار من المتصفح واللوحة ورا */
    function outside(card) {
        if (document.hidden && outsider?.dataset.now === 'on') return;   // بيوصله من السيرفر (sw.js)
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        const n = new Notification(card.head, { body: card.more, icon: '/favicon-192.png', tag: card.key ?? 'many', dir: 'rtl', lang: 'ar' });
        n.onclick = () => { window.focus(); n.close(); if (!card.url) toggleNews(true); else if (isHere(card.url)) go(card.url); else location.href = card.url; };
    }

    /** بطاقة بزاوية اللوحة تقول ليش رن، وتختفي وحدها بعد 20 ثانية من النظر. بلا رابط = تفتح القائمة */
    function show({ head, more, url }) {
        const box = $('#arrivals');
        const card = document.createElement('div');
        card.className = 'arrival';
        const text = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = head;
        const line = document.createElement('span');
        line.textContent = more;
        text.append(strong, line);
        card.append(text);
        if (!url || !isOpen(url)) {   // صفحته مفتوحة قدامه: السبب يكفي
            const open = document.createElement(url ? 'a' : 'button');
            open.className = 'btn';
            open.textContent = url ? 'افتحه' : 'شوفهم';
            if (url) open.href = url; else open.type = 'button';
            open.addEventListener('click', (e) => {
                card.remove();
                if (!url) return toggleNews(true);
                if (e.metaKey || e.ctrlKey || e.shiftKey || !isHere(url)) return;
                e.preventDefault();
                go(url);
            });
            card.append(open);
        }
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'arrival-close';
        close.setAttribute('aria-label', 'إخفاء');
        close.textContent = '×';
        close.addEventListener('click', () => card.remove());
        card.append(close, bee('arrival-bee'));
        box.prepend(card);
        [...box.children].slice(3).forEach((old) => old.remove());
        const fade = () => setTimeout(() => (document.hidden ? document.addEventListener('visibilitychange', fade, { once: true }) : card.remove()), 20000);
        fade();
    }
    drawBell();
    payOwed();

    // ===== التحديث الحي =====
    const EVERY = 4000;
    let asking = false;

    async function ask() {
        if (asking || working) return;
        asking = true;
        try {
            const res = await fetch(body.dataset.liveUrl, { headers: { Accept: 'application/json' }, cache: 'no-store' });
            if (res.status === 401 || res.status === 403) { location.reload(); return; }
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const now = await res.json();
            body.classList.remove('is-offline');
            // الأوقات ("منذ دقيقة") تتجدد كل دقيقة حتى لو لم يتغيّر شيء
            if (now.stamp !== stamp || Date.now() - loadedAt > 60000) await load(location.href);
        } catch {
            body.classList.add('is-offline');
        } finally {
            asking = false;
        }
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
        settle();
        ask();
    });
    visited();
    hear();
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
