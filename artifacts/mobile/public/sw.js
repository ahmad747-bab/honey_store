/* Shows notifications while the web version of the app is closed (lib/push.web.ts turns them on). */
const base = new URL('./', self.location.href);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const message = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(message.title || 'عسل إسراء الملكي', {
      body: message.body,
      tag: message.tag,
      dir: message.dir,
      icon: new URL('icon-192.png', base).href,
      badge: new URL('badge.png', base).href,
      data: { path: message.path || '/home' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { path } = event.notification.data;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (pages) => {
      const page = pages.find((client) => client.url.startsWith(base.href));
      if (!page) return self.clients.openWindow(new URL(path.replace(/^\//, ''), base).href);
      await page.focus();
      page.postMessage({ path });
    }),
  );
});
