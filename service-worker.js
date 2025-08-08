/*
  Service worker for ShanShine.

  This script implements a simple caching strategy to enable offline
  capabilities. Core application files are precached during the
  installation phase. Subsequent network requests are intercepted and
  served from the cache if available. When fetching newer versions,
  responses are stored back into the cache. The cache name includes
  a version string so that old caches can be cleaned up on activation.
*/

const CACHE_VERSION = 'v1';
const CACHE_NAME = `shanshine-cache-${CACHE_VERSION}`;

// List of URLs to precache. Note: relative URLs are resolved against
// the scope of the service worker (the site root).
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/service-worker.js',
  '/app/css/main.css',
  '/app/js/config.js',
  '/app/js/ui-kit.js',
  '/app/js/router.js',
  '/app/js/app.js',
  '/app/views/splash.js',
  '/app/views/home.js',
  '/app/views/goal.js',
  '/app/views/reports.js',
  '/app/assets/icon_64.png',
  '/app/assets/icon_128.png',
  '/app/assets/icon_192.png',
  '/app/assets/icon_256.png',
  '/app/assets/icon_512.png',
  '/app/assets/splash.png'
];

self.addEventListener('install', (event) => {
  // Perform install steps: open cache and add core assets
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Clean up old caches
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        // Optionally cache the new resource for future use
        return caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, networkResponse.clone());
          return networkResponse;
        });
      }).catch(() => {
        // When offline and resource not cached, we could return a fallback.
        // For now simply reject.
        return Promise.reject('no-match');
      });
    })
  );
});