import { excerptAround, htmlToText, oneLine, safeText, structuredText } from '../html';
import { readJson, readText, probeFetch } from '../http';
import { sourcesMatchingName, sourcesNear, type OfficialSource } from '../registry';
import type { ProbeEvidence } from '../types';

type SearchResult = {
  title: string;
  url: string;
  snippet: string | null;
};

type WpSearchResult = { id: number; title: string; url: string };

const decodeMarkup = (value: string): string =>
  htmlToText(value).replace(/\s+/g, ' ').trim();

const coimbatoreSearch = async (query: string): Promise<SearchResult[]> => {
  const url = `https://coimbatore.nic.in/?s=${encodeURIComponent(query)}`;
  const html = await readText(url);
  const items = html.split('<div class="searchItem">').slice(1, 4);
  return items.flatMap((chunk): SearchResult[] => {
    const block = chunk.split('</div>')[0] ?? '';
    const anchor = block.match(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) return [];
    const title = decodeMarkup(anchor[2]);
    const paragraph = block.match(/<p>([\s\S]*?)<\/p>/i)?.[1] ?? '';
    return [
      {
        title,
        url: anchor[1],
        snippet: paragraph ? oneLine(decodeMarkup(paragraph), 300) : null,
      },
    ];
  });
};

const atrSearch = async (query: string): Promise<SearchResult[]> => {
  const url = `https://atrpollachi.org/wp-json/wp/v2/search?search=${encodeURIComponent(
    query,
  )}&per_page=4`;
  const results = await readJson<WpSearchResult[]>(url);
  const top = results.slice(0, 3);
  return Promise.all(
    top.map(async (result) => {
      let snippet: string | null = null;
      try {
        const html = await readText(result.url);
        snippet = excerptAround(safeText(html, 30_000), [query], 280);
      } catch {
        snippet = null;
      }
      return {
        title: decodeMarkup(result.title),
        url: result.url,
        snippet,
      };
    }),
  );
};

const sourceSnippet = async (
  source: OfficialSource,
  terms: string[],
): Promise<{ snippet: string | null; ok: boolean }> => {
  try {
    const response = await probeFetch(source.url);
    if (!response.ok) return { snippet: source.notes, ok: false };
    const text = structuredText(await response.text());
    // A page header or menu is not evidence. If the requested name never
    // appears, keep the hand-written registry note instead of quoting chrome.
    return {
      snippet: excerptAround(text, terms, 320) ?? source.notes,
      ok: true,
    };
  } catch {
    return { snippet: source.notes, ok: false };
  }
};

const registryEvidence = async (
  lat: number,
  lon: number,
  name: string,
): Promise<{ evidence: ProbeEvidence[]; attempts: number; failures: number }> => {
  const nearby = sourcesNear(lat, lon, 4).map((source) => ({
    source,
    match: source.distanceKm <= 1.5 ? ('NAME' as const) : ('NEARBY' as const),
    distanceM: Math.round(source.distanceKm * 1000),
  }));
  const named = sourcesMatchingName(name).map((source) => ({
    source,
    match: 'NAME' as const,
    distanceM: source.point
      ? Math.round(
          Math.sqrt(
            ((source.point.lat - lat) * 111_320) ** 2 +
              ((source.point.lon - lon) * 111_320 * Math.cos((lat * Math.PI) / 180)) ** 2,
          ),
        )
      : null,
  }));

  const unique = new Map<
    string,
    { source: OfficialSource; match: 'NAME' | 'NEARBY'; distanceM: number | null }
  >();
  for (const entry of [...nearby, ...named]) {
    if (!unique.has(entry.source.id)) unique.set(entry.source.id, entry);
  }

  const picked = [...unique.values()]
    .sort((a, b) => {
      const aScore = a.match === 'NAME' ? 0 : 1;
      const bScore = b.match === 'NAME' ? 0 : 1;
      return aScore - bScore || (a.distanceM ?? 0) - (b.distanceM ?? 0);
    })
    .slice(0, 3);

  let failures = 0;
  const evidence = await Promise.all(
    picked.map(async ({ source, match, distanceM }) => {
      const { snippet, ok } = await sourceSnippet(source, [
        name,
        ...source.matchNames.filter(
          (token) => !['coimbatore', 'tamil nadu', 'india', 'pollachi'].includes(token),
        ),
      ]);
      if (!ok) failures += 1;
      return {
        id: `gov-${source.id}`,
        kind: 'GOVERNMENT' as const,
        publisher: source.publisher,
        title: source.title,
        url: source.url,
        snippet,
        retrievedAt: source.retrievedAt,
        license: 'Government of Tamil Nadu / India — check page for reuse terms',
        official: true,
        distanceM,
        match,
      };
    }),
  );

  return { evidence, attempts: picked.length, failures };
};

export type GovernmentResult = {
  evidence: ProbeEvidence[];
  attempts: number;
  failures: number;
};

export const governmentEvidence = async (
  lat: number,
  lon: number,
  name: string,
): Promise<GovernmentResult> => {
  const query = name.trim();
  const registry = await registryEvidence(lat, lon, query).catch(() => ({
    evidence: [] as ProbeEvidence[],
    attempts: 0,
    failures: 0,
  }));

  if (query.length < 3) return registry;

  const [cbe, atr] = await Promise.allSettled([
    coimbatoreSearch(query),
    atrSearch(query),
  ]);

  const searchEvidence: ProbeEvidence[] = [];
  if (cbe.status === 'fulfilled') {
    for (const result of cbe.value.slice(0, 2)) {
      searchEvidence.push({
        id: `gov-cbe-search-${result.url}`,
        kind: 'GOVERNMENT',
        publisher: 'Coimbatore District Administration',
        title: result.title,
        url: result.url,
        snippet: result.snippet,
        retrievedAt: new Date().toISOString().slice(0, 10),
        license: 'Government of Tamil Nadu / India — check page for reuse terms',
        official: true,
        distanceM: null,
        match: 'NAME',
      });
    }
  }
  if (atr.status === 'fulfilled') {
    for (const result of atr.value.slice(0, 2)) {
      searchEvidence.push({
        id: `gov-atr-search-${result.url}`,
        kind: 'GOVERNMENT',
        publisher: 'Anamalai Tiger Reserve',
        title: result.title,
        url: result.url,
        snippet: result.snippet,
        retrievedAt: new Date().toISOString().slice(0, 10),
        license: 'Anamalai Tiger Reserve — check page for reuse terms',
        official: true,
        distanceM: null,
        match: 'NAME',
      });
    }
  }

  // Site-search results can repeat a registry page. Prefer the registry copy
  // because it carries a hand-checked retrieval date.
  const seen = new Set(registry.evidence.map((entry) => entry.url.replace(/\/$/, '')));
  const fresh = searchEvidence.filter((entry) => {
    const key = entry.url.replace(/\/$/, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    evidence: [...registry.evidence, ...fresh].slice(0, 6),
    attempts: registry.attempts + (cbe.status === 'fulfilled' ? 1 : 0) + (atr.status === 'fulfilled' ? 1 : 0),
    failures: registry.failures + (cbe.status === 'rejected' ? 1 : 0) + (atr.status === 'rejected' ? 1 : 0),
  };
};
