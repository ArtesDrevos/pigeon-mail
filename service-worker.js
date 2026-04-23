const CACHE_NAME = 'pigeon-mail-v1';
const urlsToCache = ['/', '/index.html', '/style.css', '/script.js', '/manifest.json'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache)));
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n)))));
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.url.includes('supabase.co')) return;
    event.respondWith(caches.match(event.request).then(resp => resp || fetch(event.request).then(netResp => {
        if (netResp && netResp.status === 200) {
            const clone = netResp.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return netResp;
    })).catch(() => event.request.mode === 'navigate' ? caches.match('/index.html') : new Response('Офлайн', { status: 503 })));
});

self.addEventListener('push', (event) => {
    let data = { title: '🕊️ Голубиная почта', body: 'Новое письмо!' };
    if (event.data) try { data = event.data.json(); } catch(e) { data.body = event.data.text(); }
    event.waitUntil(self.registration.showNotification(data.title, {
        body: data.body,
        icon: 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 100 100\'%3E%3Ctext x=\'50\' y=\'70\' font-size=\'60\' text-anchor=\'middle\'%3E🕊️%3C/text%3E%3C/svg%3E',
        badge: 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 100 100\'%3E%3Ctext x=\'50\' y=\'70\' font-size=\'60\' text-anchor=\'middle\'%3E🕊️%3C/text%3E%3C/svg%3E',
        vibrate: [200, 100, 200],
        tag: 'pigeon-mail',
        renotify: true
    }));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
        for (const c of clients) if (c.url.includes(self.location.origin) && 'focus' in c) return c.focus();
        return clients.openWindow('/');
    }));
});