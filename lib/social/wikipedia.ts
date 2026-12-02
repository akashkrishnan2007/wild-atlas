export interface WikipediaHistory {
  title: string;
  summary: string;
  historyExcerpt: string | null;
  pageUrl: string;
  thumbnailUrl: string | null;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const wikiCache = new Map<string, { value: WikipediaHistory | null; expiresAt: number }>();

const WIKI_HEADERS = {
  'User-Agent': 'WildAtlasFieldCompanion/1.0 (https://urimaiguide-ten.vercel.app/)',
  Accept: 'application/json',
};

const stripHtml = (html: string): string =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
    .replace(/<span[^>]*class="[^"]*mw-editsection[^"]*"[^>]*>[\s\S]*?<\/span>/gi, ' ')
    .replace(/\[[^\]]*\bedit\b[^\]]*\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[\d+\]/g, '')
    .replace(/\bedit\s+edit\s+source\b/gi, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const normalizeTokens = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !['the', 'and', 'coimbatore', 'india', 'tamil', 'nadu', 'temple', 'falls'].includes(t));

const isRelevantTitle = (query: string, candidateTitle: string): boolean => {
  const qTokens = normalizeTokens(query);
  if (qTokens.length === 0) return false;
  const titleLower = candidateTitle.toLowerCase();
  return qTokens.some((tok) => titleLower.includes(tok));
};

async function fetchSummaryByTitle(title: string): Promise<{
  title: string;
  extract: string;
  pageUrl: string;
  thumbnailUrl: string | null;
} | null> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
      { headers: WIKI_HEADERS, signal: AbortSignal.timeout(5_000), cache: 'force-cache' },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      type?: string;
      title?: string;
      extract?: string;
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    };
    if (!json.extract || json.type === 'disambiguation') return null;
    return {
      title: json.title ?? title,
      extract: json.extract,
      pageUrl:
        json.content_urls?.desktop?.page ??
        `https://en.wikipedia.org/wiki/${encodeURIComponent((json.title ?? title).replace(/\s+/g, '_'))}`,
      thumbnailUrl: json.thumbnail?.source ?? null,
    };
  } catch {
    return null;
  }
}

async function fetchHistorySectionText(title: string): Promise<string | null> {
  try {
    const secRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=sections&format=json`,
      { headers: WIKI_HEADERS, signal: AbortSignal.timeout(4_500), cache: 'force-cache' },
    );
    if (!secRes.ok) return null;
    const secJson = (await secRes.json()) as {
      parse?: { sections?: Array<{ index?: string; line?: string }> };
    };
    const sections = secJson.parse?.sections ?? [];
    const target = sections.find((s) =>
      /^(history|background|origin|etymology|legend|architecture)/i.test(stripHtml(s.line ?? '')),
    );
    if (!target?.index) return null;

    const textRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&section=${encodeURIComponent(target.index)}&prop=text&format=json`,
      { headers: WIKI_HEADERS, signal: AbortSignal.timeout(4_500), cache: 'force-cache' },
    );
    if (!textRes.ok) return null;
    const textJson = (await textRes.json()) as {
      parse?: { text?: { '*'?: string } };
    };
    const rawHtml = textJson.parse?.text?.['*'];
    if (!rawHtml) return null;
    const clean = stripHtml(rawHtml);
    return clean.length > 40 ? clean.slice(0, 650) : null;
  } catch {
    return null;
  }
}

/**
 * Fetches Wikipedia summary and dedicated History section excerpt for a place name
 * or nearby geographic coordinate, cached in memory for fast repeat lookups.
 */
export async function getLocationWikipediaHistory(
  placeName: string,
  coords?: { lat: number; lon: number },
): Promise<WikipediaHistory | null> {
  const cleaned = placeName
    .replace(/\([^)]*\)/g, '')
    .replace(/\b(Pvt Ltd|Viewpoint|Amusement Park)\b/gi, '')
    .trim();

  const cacheKey = `${cleaned.toLowerCase()}:${coords ? `${coords.lat.toFixed(2)},${coords.lon.toFixed(2)}` : ''}`;
  const cached = wikiCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let matchedTitle: string | null = null;

  try {
    const searchQuery = cleaned.toLowerCase().includes('coimbatore')
      ? cleaned
      : `${cleaned} Tamil Nadu`;
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchQuery)}&srlimit=3&format=json`;
    const searchRes = await fetch(searchUrl, {
      headers: WIKI_HEADERS,
      signal: AbortSignal.timeout(4_500),
      cache: 'force-cache',
    });
    if (searchRes.ok) {
      const searchJson = (await searchRes.json()) as {
        query?: { search?: Array<{ title?: string }> };
      };
      const candidates = (searchJson.query?.search ?? [])
        .map((c) => c.title)
        .filter((t): t is string => Boolean(t));
      matchedTitle =
        candidates.find((t) => isRelevantTitle(cleaned, t)) ?? null;
    }

    if (!matchedTitle && coords) {
      const geoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${coords.lat}|${coords.lon}&gsradius=350&gslimit=5&format=json`;
      const geoRes = await fetch(geoUrl, {
        headers: WIKI_HEADERS,
        signal: AbortSignal.timeout(4_500),
        cache: 'force-cache',
      });
      if (geoRes.ok) {
        const geoJson = (await geoRes.json()) as {
          query?: { geosearch?: Array<{ title?: string }> };
        };
        const geoCandidates = (geoJson.query?.geosearch ?? [])
          .map((g) => g.title)
          .filter((t): t is string => Boolean(t));
        matchedTitle = geoCandidates.find((t) => isRelevantTitle(cleaned, t)) ?? null;
      }
    }
  } catch {
    // Ignore transient Wikipedia search errors
  }

  if (!matchedTitle) {
    wikiCache.set(cacheKey, { value: null, expiresAt: Date.now() + 30 * 60_000 });
    return null;
  }

  const [summary, historyExcerpt] = await Promise.all([
    fetchSummaryByTitle(matchedTitle),
    fetchHistorySectionText(matchedTitle),
  ]);

  const result: WikipediaHistory | null =
    summary &&
    /coimbatore|tamil nadu|western ghats|nilgiri|anaimalai|valparai|pollachi|siruvani/i.test(
      summary.extract,
    )
      ? {
          title: summary.title,
          summary: summary.extract,
          historyExcerpt,
          pageUrl: summary.pageUrl,
          thumbnailUrl: summary.thumbnailUrl,
        }
      : null;

  if (wikiCache.size >= 200) {
    const oldestKey = wikiCache.keys().next().value;
    if (oldestKey) wikiCache.delete(oldestKey);
  }
  wikiCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
  return result;
}
