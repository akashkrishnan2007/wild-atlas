import { env } from '@/lib/env';

/**
 * Firecrawl is the pre-approval data source for Instagram/Facebook/YouTube.
 *
 * Use the v2 API. v1 is deprecated and the old `api.firecrawl.ai` hostname in
 * earlier scout code does not resolve at all.
 */
const firecrawlBase = (): string =>
  (env.FIRECRAWL_API_BASE || 'https://api.firecrawl.dev/v2').replace(/\/+$/, '');

export const hasFirecrawl = (): boolean => Boolean(env.FIRECRAWL_API_KEY);

export interface FirecrawlWebResult {
  url: string;
  title?: string;
  description?: string;
  position?: number;
}

export interface FirecrawlImageResult {
  title?: string;
  imageUrl: string;
  url?: string;
  position?: number;
}

export interface FirecrawlSearchResult {
  ok: boolean;
  web: FirecrawlWebResult[];
  images: FirecrawlImageResult[];
  news: FirecrawlWebResult[];
  creditsUsed?: number;
  error?: string;
}

export interface FirecrawlScrapeResult {
  ok: boolean;
  markdown?: string;
  metadata?: Record<string, unknown>;
  error?: string;
}

type V2SearchPayload = {
  success?: boolean;
  data?: {
    web?: Array<{ url?: string; title?: string; description?: string; position?: number }>;
    images?: Array<{ title?: string; imageUrl?: string; url?: string; position?: number }>;
    news?: Array<{ url?: string; title?: string; description?: string; position?: number }>;
  };
  creditsUsed?: number;
  error?: string;
};

const SEARCH_CACHE_TTL_MS = 10 * 60_000;
const SEARCH_FAILURE_TTL_MS = 60_000;
const searchCache = new Map<string, { expiresAt: number; value: FirecrawlSearchResult }>();
const inFlightSearches = new Map<string, Promise<FirecrawlSearchResult>>();

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;

/**
 * Firecrawl web/image/news search. `location` accepts a country name such as
 * "India"; two-letter codes return empty results on the hosted API.
 */
export async function firecrawlSearch(options: {
  query: string;
  limit?: number;
  sources?: Array<'web' | 'images' | 'news'>;
  location?: string | null;
  timeoutMs?: number;
}): Promise<FirecrawlSearchResult> {
  const key = env.FIRECRAWL_API_KEY;
  const empty: FirecrawlSearchResult = { ok: false, web: [], images: [], news: [] };
  if (!key) return { ...empty, error: 'FIRECRAWL_API_KEY is not configured.' };

  const cacheKey = JSON.stringify({
    query: options.query,
    limit: options.limit ?? 8,
    sources: [...(options.sources ?? ['web'])].sort(),
    location: options.location === null ? null : options.location ?? 'India',
  });

  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const pending = inFlightSearches.get(cacheKey);
  if (pending) return pending;

  const request = runFirecrawlSearch(options, key)
    .then((result) => {
      searchCache.set(cacheKey, {
        value: result,
        expiresAt: Date.now() + (result.ok ? SEARCH_CACHE_TTL_MS : SEARCH_FAILURE_TTL_MS),
      });
      return result;
    })
    .finally(() => {
      inFlightSearches.delete(cacheKey);
    });

  inFlightSearches.set(cacheKey, request);
  return request;
}

async function runFirecrawlSearch(
  options: {
    query: string;
    limit?: number;
    sources?: Array<'web' | 'images' | 'news'>;
    location?: string | null;
    timeoutMs?: number;
  },
  key: string,
): Promise<FirecrawlSearchResult> {
  const empty: FirecrawlSearchResult = { ok: false, web: [], images: [], news: [] };

  try {
    const response = await fetch(`${firecrawlBase()}/search`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        query: options.query,
        limit: Math.min(Math.max(options.limit ?? 8, 1), 20),
        sources: options.sources ?? ['web'],
        ...(options.location === null ? {} : { location: options.location ?? 'India' }),
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
      cache: 'no-store',
    });

    const payload = (await response.json()) as V2SearchPayload;
    if (!response.ok || payload.success === false) {
      return {
        ...empty,
        creditsUsed: payload.creditsUsed,
        error: payload.error ?? `Firecrawl search HTTP ${response.status}`,
      };
    }

    const web = (payload.data?.web ?? [])
      .filter((entry): entry is { url: string; title?: string; description?: string; position?: number } =>
        typeof entry.url === 'string' && entry.url.length > 0,
      )
      .map((entry) => ({
        url: entry.url,
        title: entry.title,
        description: entry.description,
        position: entry.position,
      }));

    const images = (payload.data?.images ?? [])
      .filter((entry): entry is { imageUrl: string; title?: string; url?: string; position?: number } =>
        typeof entry.imageUrl === 'string' && entry.imageUrl.length > 0,
      )
      .map((entry) => ({
        imageUrl: entry.imageUrl,
        title: entry.title,
        url: entry.url,
        position: entry.position,
      }));

    const news = (payload.data?.news ?? [])
      .filter((entry): entry is { url: string; title?: string; description?: string; position?: number } =>
        typeof entry.url === 'string' && entry.url.length > 0,
      )
      .map((entry) => ({
        url: entry.url,
        title: entry.title,
        description: entry.description,
        position: entry.position,
      }));

    return {
      ok: true,
      web,
      images,
      news,
      creditsUsed: payload.creditsUsed,
    };
  } catch (error) {
    return {
      ...empty,
      error: error instanceof Error ? error.message : 'Firecrawl search failed.',
    };
  }
}

/** Scrapes one public page through Firecrawl v2. */
export async function firecrawlScrape(options: {
  url: string;
  timeoutMs?: number;
  onlyMainContent?: boolean;
}): Promise<FirecrawlScrapeResult> {
  const key = env.FIRECRAWL_API_KEY;
  if (!key) return { ok: false, error: 'FIRECRAWL_API_KEY is not configured.' };

  try {
    const response = await fetch(`${firecrawlBase()}/scrape`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        url: options.url,
        formats: ['markdown'],
        onlyMainContent: options.onlyMainContent !== false,
        timeout: options.timeoutMs ?? 30_000,
      }),
      signal: AbortSignal.timeout((options.timeoutMs ?? 30_000) + 5_000),
      cache: 'no-store',
    });

    const payload = (await response.json()) as {
      success?: boolean;
      data?: { markdown?: string; metadata?: Record<string, unknown> };
      error?: string;
    };

    if (!response.ok || payload.success === false) {
      return { ok: false, error: payload.error ?? `Firecrawl scrape HTTP ${response.status}` };
    }

    return {
      ok: true,
      markdown: payload.data?.markdown,
      metadata: asRecord(payload.data?.metadata),
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Firecrawl scrape failed.',
    };
  }
}
