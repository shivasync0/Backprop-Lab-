let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null

/**
 * Registers the Pyodide asset caching service worker once in supported browsers.
 */
export function registerPyodideServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null)
  }

  if (!registrationPromise) {
    registrationPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => null)
  }

  return registrationPromise
}
