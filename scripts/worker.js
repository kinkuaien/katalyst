// This file is prefixed with RELEASE, STORE and ASSETS by the build.
// A complete installation is promoted only after every asset has passed its digest check.
const root = self.registration.scope
const urlFor = (name) => new URL(name === 'index.html' ? './' : name, root).href
async function verify(name, response) {
  if (!response?.ok) throw Error('Missing offline asset ' + name)
  const bytes = await crypto.subtle.digest('SHA-256', await response.arrayBuffer())
  const hex = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
  if (hex !== ASSETS[name]) throw Error('Mismatched offline asset ' + name)
}
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const files = await Promise.all(
        Object.keys(ASSETS).map(async (name) => {
          const response = await fetch(urlFor(name), { cache: 'no-store', credentials: 'same-origin' })
          await verify(name, response.clone())
          return [name, response]
        }),
      )
      const target = await caches.open(STORE)
      for (const [name, response] of files) await target.put(urlFor(name), response)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      const own = 'katalyst@' + root + '#'
      for (const key of await caches.keys())
        if (key.startsWith(own) && key !== STORE) await caches.delete(key)
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !url.href.startsWith(root)) return
  const name = url.pathname.slice(new URL(root).pathname.length) || 'index.html'
  if (!Object.hasOwn(ASSETS, name)) return
  event.respondWith(
    (async () => {
      const store = await caches.open(STORE)
      const old = await store.match(urlFor(name))
      if (old) return old
      const response = await fetch(urlFor(name), { cache: 'no-store' })
      await verify(name, response.clone())
      await store.put(urlFor(name), response.clone())
      return response
    })(),
  )
})
self.addEventListener('message', (event) => {
  if (event.data !== 'check' || !event.ports.length) return
  event.waitUntil(
    (async () => {
      let ready = false
      try {
        const store = await caches.open(STORE)
        await Promise.all(Object.keys(ASSETS).map(async (k) => verify(k, await store.match(urlFor(k)))))
        ready = true
      } catch {}
      event.ports[0].postMessage({ ready, version: RELEASE })
    })(),
  )
})
