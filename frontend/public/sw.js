/* FoodLoop service worker: shows push alerts and opens the right page on tap. */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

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
