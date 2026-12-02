/**
 * Process-local TTL cache. Deliberately dependency-free: the corpus is small
 * and each serverless instance can hold its own copy. HTTP Cache-Control does
 * the heavy lifting at the CDN edge.
 */
type Entry = {
  value: unknown;
  expiresAt: number;
  createdAt: number;
};

const MAX_ENTRIES = 1_000;

const store: Map<string, Entry> =
  (globalThis as unknown as { __waCache?: Map<string, Entry> }).__waCache ??
  new Map<string, Entry>();

if (process.env.NODE_ENV !== 'production') {
  (globalThis as unknown as { __waCache?: Map<string, Entry> }).__waCache = store;
}

const inFlight = new Map<string, Promise<unknown>>();

const prune = (now: number) => {
  if (store.size <= MAX_ENTRIES) return;
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
    if (store.size <= MAX_ENTRIES * 0.8) break;
  }
  if (store.size > MAX_ENTRIES) {
    const oldest = [...store.entries()]
      .sort((a, b) => a[1].createdAt - b[1].createdAt)
      .slice(0, store.size - MAX_ENTRIES);
    for (const [key] of oldest) store.delete(key);
  }
};

export const cacheGet = <T>(key: string): T | undefined => {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
};

export const cacheSet = <T>(key: string, value: T, ttlMs: number): T => {
  const now = Date.now();
  store.set(key, { value, expiresAt: now + ttlMs, createdAt: now });
  prune(now);
  return value;
};

export const cacheDelete = (prefix: string): void => {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
};

export const cacheClear = (): void => {
  store.clear();
  inFlight.clear();
};

/**
 * Reads through the cache and deduplicates concurrent misses. A rejected
 * promise is never cached.
 */
export const cached = async <T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> => {
  const hit = cacheGet<T>(key);
  if (hit !== undefined) return hit;

  const pending = inFlight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = loader()
    .then((value) => {
      cacheSet(key, value, ttlMs);
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
};

export const TTL = {
  taxonomy: 300_000,
  towns: 300_000,
  places: 300_000,
  matrix: 300_000,
  dossier: 300_000,
  suggest: 60_000,
  pack: 60_000,
  config: 3_600_000,
} as const;
