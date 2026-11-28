/* eslint-disable no-restricted-globals */
// Service Worker caching Pyodide WASM & NumPy wheel assets for instant repeat runs.
// Leaves all Next.js pages, API routes, and Supabase auth requests untouched.

const CACHE_NAME = 'backprop-pyodide-v1'

function isPyodideAssetRequest(urlString) {
  try {
    const url = new URL(urlString)
    return (
      (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/pyodide/')) ||
      url.pathname.startsWith('/pyodide/')
    )
  } catch {
    return false
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('backprop-pyodide-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !isPyodideAssetRequest(request.url)) {
    return
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request)
      if (cached) {
        return cached
      }

      const response = await fetch(request)
      if (response && (response.ok || response.type === 'opaque')) {
        await cache.put(request, response.clone())
      }
      return response
    })
  )
})
