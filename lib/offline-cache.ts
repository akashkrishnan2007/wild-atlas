export type OfflineCacheResult = {
  supported: boolean;
  cached: number;
  total: number;
};

const TIMEOUT_MS = 90_000;

/**
 * Asks the service worker to fetch and cache dossier pages plus their Next.js
 * chunks. This is what makes a downloaded Trip Pack reopen after a cold start
 * instead of only surviving in the current tab.
 */
export async function cacheTripPackPages(urls: string[]): Promise<OfflineCacheResult> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { supported: false, cached: 0, total: urls.length };
  }

  let registration: ServiceWorkerRegistration | null = null;
  try {
    registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 8_000)),
    ]);
  } catch {
    return { supported: false, cached: 0, total: urls.length };
  }

  const worker = registration?.active ?? navigator.serviceWorker.controller;
  if (!worker) return { supported: false, cached: 0, total: urls.length };

  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => {
      channel.port1.close();
      resolve({ supported: true, cached: 0, total: urls.length });
    }, TIMEOUT_MS);

    channel.port1.onmessage = (event: MessageEvent) => {
      if (event.data?.type !== 'CACHE_TRIP_PACK_DONE') return;
      window.clearTimeout(timer);
      channel.port1.close();
      const results = Array.isArray(event.data.results) ? event.data.results : [];
      resolve({
        supported: true,
        cached: results.filter((entry: { ok?: boolean }) => entry.ok).length,
        total: urls.length,
      });
    };

    worker.postMessage({ type: 'CACHE_TRIP_PACK', urls }, [channel.port2]);
  });
}

export async function evictTripPackPages(urls: string[]): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const worker = navigator.serviceWorker.controller;
  if (!worker) return;
  worker.postMessage({ type: 'EVICT_URLS', urls });
}
