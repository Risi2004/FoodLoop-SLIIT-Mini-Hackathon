/*
 * FoodLoop service worker: shows push alerts, opens the right page on tap,
 * and shows a friendly page when a screen is opened without a connection.
 *
 * Only the offline page and its icon are cached. Food, claims and deliveries
 * always come live from the server, so nobody acts on stale data.
 */

const CACHE = 'foodloop-offline-v1'
const OFFLINE_URL = '/offline.html'
const PRECACHE = [OFFLINE_URL, '/icons/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))
      await self.clients.claim()
    })()
  )
})

// Page loads go to the network as usual; only when that fails is the offline page shown
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)))
    return
  }
  // The offline page's own icon, when there is no connection to fetch it
  if (new URL(request.url).pathname === '/icons/icon-192.png') {
    event.respondWith(fetch(request).catch(() => caches.match(request)))
  }
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'FoodLoop', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'FoodLoop', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/favicon.svg',
      tag: data.tag, // a newer alert about the same thing replaces the old one
      data: { link: data.link || '/' },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.link || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      // Reuse a FoodLoop tab if there is one
      for (const client of open) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          await client.focus()
          if ('navigate' in client) return client.navigate(target)
          return undefined
        }
      }
      return self.clients.openWindow(target)
    })()
  )
})
