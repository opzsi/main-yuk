/**
 * sw.js - Service Worker untuk Main Yuk! PWA
 * Cache-first untuk semua aset lokal, offline penuh setelah load pertama.
 */

'use strict';

const CACHE_NAME = 'main-yuk-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/js/app.js',
  '/js/ballsort.js',
  '/js/blok.js',
  '/js/audio.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
];

// Install: pre-cache semua aset
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate: hapus cache lama
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: cache-first untuk semua request lokal
self.addEventListener('fetch', event => {
  // Hanya handle GET request ke origin sendiri
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Cache response valid
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
