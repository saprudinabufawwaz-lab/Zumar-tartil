
const CACHE_VERSION = "zst-pwa-v2";

self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

// Wajib tersedia agar Chrome mengenali
// service worker untuk instalasi PWA.
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  event.respondWith(fetch(event.request));
});
