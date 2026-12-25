/* تنبيهات الموقع والصفحة مسكّرة (المورد والمندوب والزبون والأدمن). يشغّلها js/notify.js، والنصوص من App\Services\Notify\PageNotices.
   تطبيق /m/ له ملفه الخاص. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

self.addEventListener('push', (event) => {
    const { title, body, tag, lang, dir, url, home } = event.data?.json() ?? {};
    const show = () => self.registration.showNotification(title || 'عسل إسراء الملكي', {
        body, lang, dir,
        tag: tag || 'store', renotify: true,   // خبر جديد عن نفس الطلب يحل محل القديم ويرن من جديد
        icon: '/icons/icon-192.png', badge: '/icons/badge.png', vibrate: [180, 80, 180, 80, 260],
        data: { url: url || '/', home },
    });
    // اللوحة مفتوحة قدامه: هي بترن وبتعرض الخبر بنفسها
    event.waitUntil(windows().then((pages) => (home && pages.some((p) => p.visibilityState === 'visible' && new URL(p.url).pathname.startsWith(home)) ? null : show())));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const url = new URL(event.notification.data.url, self.location.origin);
    event.waitUntil((async () => {
        const { home } = event.notification.data;   // اللوحة: أي صفحة منها مفتوحة بتكفي، وهي بتروح للخبر
        const page = (await windows()).find(({ url: at }) => (home ? new URL(at).pathname.startsWith(home) : new URL(at).pathname === url.pathname));
        try {
            if (! page) throw null;
            await page.focus();
            page.postMessage(home ? { visit: url.href } : { goTo: url.hash });   // بلا إعادة تحميل: التحميل يوقف موقع المندوب
        } catch { await self.clients.openWindow(url.href); }
    })());
});
