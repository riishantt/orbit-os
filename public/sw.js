const CACHE_NAME = "orbit-pwa-v1";
const ASSETS_TO_CACHE = [
  "/",
  "/favicon.ico",
  "/manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request) || caches.match("/"))
  );
});

// Handle incoming Web Push notifications via VAPID (§15)
self.addEventListener("push", (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    event.waitUntil(
      self.registration.showNotification(data.title || "Orbit Reminder", {
        body: data.body || "Time block occurrence scheduled.",
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        silent: data.silent !== undefined ? Boolean(data.silent) : true,
        data: { url: data.url || "/" },
      })
    );
  } catch (e) {
    event.waitUntil(
      self.registration.showNotification("Orbit Reminder", {
        body: event.data.text(),
        icon: "/favicon.ico",
        silent: true,
      })
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      if (windowClients.length > 0) {
        windowClients[0].focus();
        return windowClients[0].navigate(urlToOpen);
      }
      return clients.openWindow(urlToOpen);
    })
  );
});
