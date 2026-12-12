try {
  importScripts('/firebase-messaging-sw.js');
} catch (err) {
  console.warn('FCM SW script import failed:', err);
}

const CACHE_NAME = 'famcal-shell-v11';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/modules/firebase-init.js',
  '/modules/notifications.js',
  '/modules/shifts.js',
  '/modules/splash.js',
  '/modules/updater.js',
  '/modules/navigation.js',
  '/modules/lists.js',
  '/modules/category-enhancements.js',
  '/modules/mentions.js',
  '/modules/noticeboard.js',
  '/modules/noticeboard-enhancements.js',
  '/modules/message-links.js',
  '/modules/photo-upload.js',
  '/modules/message-read-receipts.js',
  '/modules/messages.js',
  '/modules/message-reactions.js',
  '/modules/snow-overlay.js',
  '/modules/whats-new.js',
  '/modules/help-guide.js',
  '/modules/calendar-scroll.js',
  '/modules/accent-colors.js',
  '/modules/birthdays.js',
  '/modules/calendar-enhancements.js',
  '/modules/agenda-search.js',
  '/modules/typing-indicator.js',
  '/app.js',
  '/style.css',
  '/styles/base.css',
  '/styles/calendar.css',
  '/styles/calendar-enhancements.css',
  '/styles/agenda-search.css',
  '/styles/modals.css',
  '/styles/noticeboard.css',
  '/styles/noticeboard-enhancements.css',
  '/styles/messages.css',
  '/styles/message-reactions.css',
  '/styles/snow-overlay.css',
  '/JustUs Splash.png',
  '/JustUs Icon.png'
];

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(SHELL_ASSETS);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  if (requestUrl.pathname.includes('/api/')) {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request);
    })
  );
});
