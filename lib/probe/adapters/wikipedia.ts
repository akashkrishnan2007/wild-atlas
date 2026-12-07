import { haversineMeters } from '@/lib/geo';
import { readJson } from '../http';
import { oneLine } from '../html';
import type { ProbeEvidence } from '../types';

type GeoSearchResponse = {
  query?: {
    geosearch?: GeoPage[];
  };
};

type GeoPage = {
  pageid: number;
  title: string;
  lat: number;
  lon: number;
  dist: number;
};

type SummaryResponse = {
  title?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
  thumbnail?: { source?: string };
};

type ExtractResponse = {
  query?: {
    pages?: Record<string, { title?: string; extract?: string; fullurl?: string }>;
  };
};

export type WikipediaHit = {
  pageid: number;
  title: string;
  lat: number;
  lon: number;
  distanceM: number;
  extract: string;
  url: string;
  language: 'en' | 'ta';
};

const geosearch = async (
  language: 'en' | 'ta',
  lat: number,
  lon: number,
  radiusM: number,
): Promise<GeoPage[]> => {
  const url =
    `https://${language}.wikipedia.org/w/api.php?action=query&list=geosearch` +
    `&gscoord=${lat}%7C${lon}&gsradius=${radiusM}&gslimit=8&format=json&origin=*`;
  const data = await readJson<GeoSearchResponse>(url);
  return data.query?.geosearch ?? [];
};

const englishSummaries = async (
  pages: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }>,
): Promise<WikipediaHit[]> => {
  const top = pages.slice(0, 3);
  const results = await Promise.allSettled(
    top.map(async (page) => {
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        page.title.replace(/ /g, '_'),
      )}`;
      const summary = await readJson<SummaryResponse>(url);
      return {
        pageid: page.pageid,
        title: summary.title ?? page.title,
        lat: page.lat,
        lon: page.lon,
        distanceM: Math.round(page.dist),
        extract: oneLine(summary.extract ?? '', 420),
        url:
          summary.content_urls?.desktop?.page ??
          `https://en.wikipedia.org/?curid=${page.pageid}`,
        language: 'en' as const,
      };
    }),
  );

  return results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
};

const tamilSummaries = async (
  pages: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }>,
): Promise<WikipediaHit[]> => {
  const top = pages.slice(0, 2);
  if (top.length === 0) return [];
  const titles = top.map((page) => page.title).join('|');
  const url =
    `https://ta.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url` +
    `&explaintext=1&exlimit=2&titles=${encodeURIComponent(titles)}&format=json&origin=*`;
  try {
    const data = await readJson<ExtractResponse>(url);
    const pages = Object.values(data.query?.pages ?? {});
    return top.flatMap((page, index) => {
      const detail = pages[index];
      if (!detail?.extract) return [];
      return [
        {
          pageid: page.pageid,
          title: detail.title ?? page.title,
          lat: page.lat,
          lon: page.lon,
          distanceM: Math.round(page.dist),
          extract: oneLine(detail.extract, 420),
          url: detail.fullurl ?? `https://ta.wikipedia.org/?curid=${page.pageid}`,
          language: 'ta' as const,
        },
      ];
    });
  } catch {
    return [];
  }
};

export const nearbyWikipedia = async (
  lat: number,
  lon: number,
  radiusM = 10_000,
): Promise<WikipediaHit[]> => {
  // The MediaWiki geosearch API caps gsradius at 10 km.
  const radius = Math.min(radiusM, 10_000);
  const [englishPages, tamilPages] = await Promise.all([
    geosearch('en', lat, lon, radius).catch(() => []),
    geosearch('ta', lat, lon, radius).catch(() => []),
  ]);

  const [english, tamil] = await Promise.all([
    englishSummaries(englishPages).catch(() => []),
    tamilSummaries(tamilPages).catch(() => []),
  ]);

  const seen = new Set<string>();
  return [...english, ...tamil]
    .filter((hit) => {
      const key = `${hit.language}:${hit.pageid}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((hit) => ({
      ...hit,
      distanceM: Math.round(
        haversineMeters({ lat, lon }, { lat: hit.lat, lon: hit.lon }),
      ),
    }))
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, 4);
};

export const wikipediaEvidence = (hit: WikipediaHit): ProbeEvidence => ({
  id: `wiki-${hit.language}-${hit.pageid}`,
  kind: 'WIKIPEDIA',
  publisher: hit.language === 'ta' ? 'Tamil Wikipedia' : 'Wikipedia',
  title: hit.title,
  url: hit.url,
  snippet: hit.extract || null,
  retrievedAt: new Date().toISOString().slice(0, 10),
  license: 'CC BY-SA 4.0',
  official: false,
  distanceM: hit.distanceM,
  match: hit.distanceM <= 1_000 ? 'NAME' : 'NEARBY',
});
