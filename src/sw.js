import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";

const R2_PUBLIC_ORIGIN = "https://pub-47959f26cde042c3b37bc0f8f3f441ce.r2.dev";
const OFFLINE_MEDIA_CACHES = [
  "life-vlog-diary-image-cache",
  "life-vlog-secret-media-cache",
];

clientsClaim();
cleanupOutdatedCaches();

const navigationStrategy = new NetworkFirst({
  cacheName: "life-vlog-navigation",
  networkTimeoutSeconds: 3,
  fetchOptions: { cache: "no-store" },
  plugins: [new ExpirationPlugin({ maxEntries: 8, maxAgeSeconds: 86400 })],
});

// Keep navigations network-first so a newly published index is not hidden by
// the precached shell. If the network is slow or offline, fall back to the
// exact shell that was installed with this worker, including for deep links.
registerRoute(({ request }) => request.mode === "navigate", async ({ event, request }) => {
  try {
    return await navigationStrategy.handle({ event, request });
  } catch {
    return matchPrecache("/index.html");
  }
});

precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  ({ request, url }) =>
    url.origin === self.location.origin &&
    url.pathname.startsWith("/assets/") &&
    (request.destination === "script" || request.destination === "style"),
  new CacheFirst({
    cacheName: "life-vlog-static-runtime",
    plugins: [new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 31536000 })],
  }),
);

registerRoute(
  ({ request, url }) => request.destination === "image" && url.origin === self.location.origin,
  new StaleWhileRevalidate({
    cacheName: "life-vlog-ui-images",
    plugins: [new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 2592000 })],
  }),
);

// Serve previously downloaded diary/secret offline R2 images from CacheStorage
// so offline browsing actually hits the caches populated by offline-cache-controller.
registerRoute(
  ({ request, url }) =>
    request.method === "GET" &&
    url.origin === R2_PUBLIC_ORIGIN &&
    (request.destination === "image" || request.destination === ""),
  async ({ request }) => {
    for (const cacheName of OFFLINE_MEDIA_CACHES) {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(request.url, { ignoreVary: true });
      if (cached && (request.mode !== "cors" || cached.type !== "opaque")) return cached;
    }
    return fetch(request);
  },
);

self.addEventListener("install", () => {});
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { payload = { title: "咻蛋之家", body: event.data?.text() || "家里有新动态" }; }
  const title = payload.title || "咻蛋之家";
  const options = { body: payload.body || "家里有新动态", icon: payload.icon || "/assets/generated/app-icon-192.png", badge: payload.badge || "/assets/generated/app-icon-192.png", tag: payload.tag || "life-vlog-update", renotify: true, data: payload };
  event.waitUntil((async () => {
    await self.registration.showNotification(title, options);
    if (self.registration.setAppBadge && Number(payload.unread) > 0) await self.registration.setAppBadge(Number(payload.unread)).catch(() => {});
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) { await existing.focus(); existing.postMessage({ type: "OPEN_PUSH_NOTIFICATION", data }); return; }
    await self.clients.openWindow(targetUrl);
  })());
});
