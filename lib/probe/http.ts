import { env } from '@/lib/env';

export const PROBE_TIMEOUT_MS = 7_000;

const botHeaders = (): Record<string, string> => ({
  'user-agent': env.NOMINATIM_USER_AGENT || 'WildAtlasProbe/1.0 (research; contact@wildatlas.app)',
  accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
});

export const probeFetch = async (
  url: string,
  init: RequestInit = {},
  timeoutMs = PROBE_TIMEOUT_MS,
): Promise<Response> => {
  const response = await fetch(url, {
    ...init,
    headers: { ...botHeaders(), ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'follow',
  });
  return response;
};

export const readJson = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  const response = await probeFetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return (await response.json()) as T;
};

export const readText = async (url: string, init: RequestInit = {}): Promise<string> => {
  const response = await probeFetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.text();
};
