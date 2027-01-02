/*
 * زر التنبيهات <notify-me> (partials/notify): يشترك هالجوال بإشعارات الصفحة ولو كانت مسكّرة.
 * الحالة بـ data-now، وكل قطعة عليها data-on تظهر بحالاتها فقط:
 * off | wait | slow (طوّلت) | on | failed | blocked (مسكّرة من الجوال) | install (آيفون: لازم الشاشة الرئيسية) | insecure | unavailable
 */
(() => {
    const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const iPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

    function bytes(base64url) {
        const raw = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
        return Uint8Array.from(raw, (c) => c.charCodeAt(0));
    }

    /** اشتراك المتصفح، واحد للموقع كله. بلا نت يضل المتصفح ناطر بلا خطأ، فنوقف لحالنا */
    async function subscribe(key) {
        await navigator.serviceWorker.register('/sw.js');
        const { pushManager } = await navigator.serviceWorker.ready;
        return (await pushManager.getSubscription()) ?? Promise.race([
            pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }),
            new Promise((_, stop) => setTimeout(() => stop(new Error('timeout')), 60000)),
        ]);
    }

    class NotifyMe extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.memo = `notify:${this.dataset.url}:${this.dataset.who ?? ''}`;
            this.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this[b.dataset.do](); });
            // رجع من إعدادات الجوال بعد ما سمح
            document.addEventListener('visibilitychange', () => { if (! document.hidden && this.dataset.now === 'blocked') this.look(); });
            this.look();
        }

        set now(state) {
            this.dataset.now = state;
            this.querySelectorAll('[data-on]').forEach((n) => { n.hidden = ! n.dataset.on.split(' ').includes(state); });
        }

        get mine() { try { return localStorage.getItem(this.memo) !== null; } catch { return false; } }

        set mine(on) { try { if (on) localStorage.setItem(this.memo, '1'); else localStorage.removeItem(this.memo); } catch { /* تصفح خاص */ } }

        look() {
            if (! window.isSecureContext) return void (this.now = 'insecure');
            if (! able()) return void (this.now = iPhone() && ! installed() ? 'install' : 'unavailable');
            if (Notification.permission === 'denied') return void (this.now = 'blocked');
            const on = Notification.permission === 'granted' && this.mine;
            this.now = on ? 'on' : 'off';
            if (on) this.join(true).catch(() => {});   // المتصفح ممكن يغيّر عنوان الاشتراك: نجدده بهدوء
        }

        async start() {
            const asked = Notification.requestPermission();   // من الكبسة نفسها، وإلا سفاري ما بيسأل
            this.now = 'wait';
            const late = setTimeout(() => { if (this.dataset.now === 'wait') this.now = 'slow'; }, 9000);
            try {
                if (await asked !== 'granted') return void (this.now = Notification.permission === 'denied' ? 'blocked' : 'off');
                await this.join(false);
                this.mine = true;
                this.now = 'on';
            } catch { this.now = 'failed'; }
            clearTimeout(late);
        }

        async stop() {
            this.now = 'wait';
            try {
                const sub = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
                if (sub) await this.call('DELETE', { address: sub.endpoint });
                this.mine = false;
                this.now = 'off';
            } catch { this.now = 'on'; }
        }

        async join(again) {
            const { endpoint, keys } = (await subscribe(this.dataset.key)).toJSON();
            await this.call('POST', { address: endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, locale: document.documentElement.lang === 'en' ? 'en' : 'ar', again });
        }

        async call(method, body) {
            const res = await fetch(this.dataset.url, { method, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': this.dataset.csrf ?? '' }, body: JSON.stringify(body) });
            if (! res.ok) throw new Error(String(res.status));
        }
    }
    customElements.define('notify-me', NotifyMe);

    // كبس على التنبيه والصفحة مفتوحة: ننزل للطلب، وإذا لسا ما طلع بالصفحة ننطره شوي
    navigator.serviceWorker?.addEventListener('message', ({ data }) => {
        if (! data?.goTo) return;
        history.replaceState(null, '', data.goTo);
        let tries = 0;
        const go = () => {
            const at = document.getElementById(data.goTo.slice(1));
            if (at) at.scrollIntoView({ behavior: 'smooth', block: 'start' }); else if (++tries < 20) setTimeout(go, 400);
        };
        go();
    });
})();
