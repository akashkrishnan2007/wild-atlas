import { createHash } from 'node:crypto';
import {
  getAlertGazetteer,
  getSourceLastChecked,
  markAlertSource,
  upsertSafetyAlert,
  type GazetteerEntry,
} from '@/db/queries/alerts';
import { env } from '@/lib/env';
import { haversineMeters } from '@/lib/geo';
import type { AlertIngestResult, AlertIngestSourceResult } from './types';
import { classifyAlertText, expiryHours, impactRadiusM } from './classify';

type WeatherPoint = {
  slug: string;
  labelEn: string;
  labelTa: string;
  lat: number;
  lon: number;
};

/** Eight monitored cells across the corridor. Cheap enough to refresh every 10 min. */
export const CORRIDOR_WEATHER_POINTS: WeatherPoint[] = [
  { slug: 'coimbatore', labelEn: 'Coimbatore', labelTa: 'கோயம்புத்தூர்', lat: 11.0168, lon: 76.9558 },
  { slug: 'mettupalayam', labelEn: 'Mettupalayam', labelTa: 'மேட்டுப்பாளையம்', lat: 11.2997, lon: 76.9442 },
  { slug: 'siruvani', labelEn: 'Siruvani', labelTa: 'சிறுவாணி', lat: 11.0607, lon: 76.7703 },
  { slug: 'anaikatti', labelEn: 'Anaikatti', labelTa: 'ஆனைக்கட்டி', lat: 11.1098, lon: 76.7621 },
  { slug: 'valparai', labelEn: 'Valparai', labelTa: 'வால்பாறை', lat: 10.3266, lon: 76.9551 },
  { slug: 'topslip', labelEn: 'Topslip', labelTa: 'டாப்சிலிப்', lat: 10.4627, lon: 76.8381 },
  { slug: 'pollachi', labelEn: 'Pollachi', labelTa: 'பொள்ளாச்சி', lat: 10.658, lon: 77.008 },
  { slug: 'munnar-road', labelEn: 'Munnar road (TN border)', labelTa: 'மூணார் சாலை (தமிழ்நாடு எல்லை)', lat: 10.093, lon: 77.062 },
];

const DEFAULT_WEATHER_POINTS = CORRIDOR_WEATHER_POINTS;

const parseWeatherPoints = (raw: string): WeatherPoint[] => {
  if (!raw.trim()) return DEFAULT_WEATHER_POINTS;
  const parsed: WeatherPoint[] = [];
  for (const chunk of raw.split(',')) {
    const [slug, label, latRaw, lonRaw] = chunk.split('|').map((part) => part.trim());
    const lat = Number(latRaw);
    const lon = Number(lonRaw);
    if (!slug || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    parsed.push({ slug, labelEn: label || slug, labelTa: label || slug, lat, lon });
  }
  return parsed.length > 0 ? parsed : DEFAULT_WEATHER_POINTS;
};

const hashKey = (value: string): string =>
  createHash('sha1').update(value).digest('hex').slice(0, 32);

const normalizeText = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Finds the most specific gazetteer name mentioned in a headline/body. */
const matchGazetteer = (
  text: string,
  gazetteer: GazetteerEntry[],
): GazetteerEntry | null => {
  const haystack = normalizeText(text);
  if (!haystack) return null;
  let best: GazetteerEntry | null = null;
  let bestLength = 0;
  for (const entry of gazetteer) {
    for (const candidate of [entry.nameEn, entry.nameTa]) {
      const name = normalizeText(candidate);
      if (name.length < 4) continue;
      if (!haystack.includes(name)) continue;
      if (name.length > bestLength) {
        best = entry;
        bestLength = name.length;
      }
    }
  }
  return best;
};

/** Extra corridor names that are not town or place rows. */
const AREA_HINTS: Array<{ name: string; aliases: string[]; lat: number; lon: number; label: string }> = [
  { name: 'Nilgiris', aliases: ['nilgiris', 'nilgiri', 'நீலகிரி'], lat: 11.41, lon: 76.7, label: 'Nilgiris' },
  { name: 'Anamalai', aliases: ['anamalai', 'anamalais', 'ஆனைமலை'], lat: 10.35, lon: 77.05, label: 'Anamalai hills' },
  { name: 'Mudumalai', aliases: ['mudumalai', 'முதுமலை'], lat: 11.57, lon: 76.53, label: 'Mudumalai' },
  { name: 'Siruvani', aliases: ['siruvani', 'சிறுவாணி'], lat: 11.06, lon: 76.77, label: 'Siruvani' },
  { name: 'Anaikatti', aliases: ['anaikatti', 'ஆனைக்கட்டி'], lat: 11.11, lon: 76.76, label: 'Anaikatti' },
];

const matchAreaHint = (text: string): (typeof AREA_HINTS)[number] | null => {
  const haystack = normalizeText(text);
  return (
    AREA_HINTS.find((hint) => hint.aliases.some((alias) => haystack.includes(normalizeText(alias)))) ??
    null
  );
};

type RssItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string | null;
};

const decodeEntities = (value: string): string =>
  value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tagValue = (block: string, tag: string): string => {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return match?.[1] ? decodeEntities(match[1]) : '';
};

const parseFeed = (xml: string): RssItem[] => {
  const blocks = [
    ...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi),
    ...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi),
  ].map((match) => match[1]);

  const items: RssItem[] = [];
  for (const block of blocks.slice(0, 40)) {
    const title = tagValue(block, 'title');
    if (!title) continue;
    const linkMatch =
      block.match(/<link(?:\s[^>]*)?>([\s\S]*?)<\/link>/i)?.[1] ??
      block.match(/<link[^>]*href="([^"]+)"/i)?.[1] ??
      '';
    const link = decodeEntities(linkMatch) || '';
    const description =
      tagValue(block, 'description') || tagValue(block, 'summary') || tagValue(block, 'content');
    const pubDate =
      tagValue(block, 'pubDate') || tagValue(block, 'published') || tagValue(block, 'updated') || null;
    items.push({ title, link, description, pubDate });
  }
  return items;
};

const fetchText = async (url: string, timeoutMs = 9_000): Promise<string> => {
  const response = await fetch(url, {
    headers: {
      'user-agent': 'WildAtlasAlertBot/1.0 (+https://wildatlas.app/method)',
      accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
};

const recentEnough = (pubDate: string | null): boolean => {
  if (!pubDate) return true;
  const time = Date.parse(pubDate);
  if (!Number.isFinite(time)) return true;
  return Date.now() - time <= 72 * 3_600_000;
};

const insertNewsItem = async (options: {
  item: RssItem;
  sourceKey: string;
  sourceName: string;
  sourceKind: 'NEWS' | 'OFFICIAL';
  sourceUrl: string | null;
  gazetteer: GazetteerEntry[];
  counts: { inserted: number; updated: number; scanned: number };
}): Promise<void> => {
  const { item, sourceKey, sourceName, sourceKind, gazetteer, counts } = options;
  counts.scanned += 1;
  if (!recentEnough(item.pubDate)) return;

  const mentionText = `${item.title} ${item.description}`.slice(0, 2_000);
  const classification = classifyAlertText(mentionText, sourceKind);
  if (classification.category === 'OTHER' || classification.severity === 'GREEN') return;

  const matched = matchGazetteer(mentionText, gazetteer);
  const hint = matched ? null : matchAreaHint(mentionText);
  if (!matched && !hint) return;

  const lat = matched?.lat ?? hint?.lat ?? 0;
  const lon = matched?.lon ?? hint?.lon ?? 0;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat === 0 || lon === 0) return;

  const areaLabel = matched?.nameEn ?? hint?.label ?? null;
  const startsAt = item.pubDate && Number.isFinite(Date.parse(item.pubDate))
    ? new Date(item.pubDate).toISOString()
    : new Date().toISOString();
  const endsAt = new Date(
    Date.parse(startsAt) + expiryHours(classification.severity, classification.category) * 3_600_000,
  ).toISOString();

  const isTamilSource = /[\u0B80-\u0BFF]/.test(item.title);
  const headlineEn = isTamilSource ? '' : item.title;
  const headlineTa = isTamilSource ? item.title : '';
  const bodyEn = isTamilSource ? '' : item.description.slice(0, 700);
  const bodyTa = isTamilSource ? item.description.slice(0, 700) : '';

  const inserted = await upsertSafetyAlert({
    externalKey: `${sourceKind === 'OFFICIAL' ? 'official' : 'news'}:${hashKey(
      item.link || `${sourceName}:${item.title}`,
    )}`,
    sourceKey,
    sourceKind,
    sourceName,
    sourceUrl: item.link || options.sourceUrl,
    headlineEn,
    headlineTa,
    bodyEn,
    bodyTa,
    severity: classification.severity,
    category: classification.category,
    scope: 'POINT',
    lat,
    lon,
    areaLabel,
    geohash5: '',
    radiusM: impactRadiusM(classification.category),
    startsAt,
    endsAt,
    verified: sourceKind === 'OFFICIAL',
    raw: {
      title: item.title,
      link: item.link,
      matched: classification.matched,
      gazetteer: matched?.slug ?? hint?.name ?? null,
    },
  });
  if (!inserted) return;
  if (inserted.inserted) counts.inserted += 1;
  else counts.updated += 1;
};

const ingestRssSources = async (options: {
  feeds: string[];
  kind: 'NEWS' | 'OFFICIAL';
  gazetteer: GazetteerEntry[];
}): Promise<AlertIngestSourceResult[]> => {
  const results: AlertIngestSourceResult[] = [];

  const runOne = async (feedUrl: string): Promise<AlertIngestSourceResult> => {
    const key = `${options.kind.toLowerCase()}:${hashKey(feedUrl).slice(0, 12)}`;
    const name = (() => {
      try {
        return new URL(feedUrl).hostname.replace(/^www\./, '');
      } catch {
        return feedUrl;
      }
    })();
    const counts = { inserted: 0, updated: 0, scanned: 0 };
    try {
      const xml = await fetchText(feedUrl);
      const items = parseFeed(xml).slice(0, options.kind === 'OFFICIAL' ? 20 : 12);
      for (const item of items) {
        await insertNewsItem({
          item,
          sourceKey: key,
          sourceName: name,
          sourceKind: options.kind,
          sourceUrl: feedUrl,
          gazetteer: options.gazetteer,
          counts,
        });
      }
      await markAlertSource({
        key,
        kind: options.kind,
        name,
        url: feedUrl,
        status: 'OK',
      });
      return {
        key,
        status: 'OK',
        inserted: counts.inserted,
        scanned: counts.scanned,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error';
      await markAlertSource({
        key,
        kind: options.kind,
        name,
        url: feedUrl,
        status: 'FAILED',
        error: message.slice(0, 400),
      });
      return { key, status: 'FAILED', inserted: 0, scanned: counts.scanned, error: message };
    }
  };

  // Small concurrency cap so a slow feed never stalls the whole sweep.
  for (let index = 0; index < options.feeds.length; index += 4) {
    const batch = options.feeds.slice(index, index + 4);
    results.push(...(await Promise.all(batch.map((feed) => runOne(feed)))));
  }
  return results;
};

type OpenMeteoResponse = {
  daily?: {
    time?: string[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    wind_gusts_10m_max?: number[];
    weather_code?: number[];
  };
  hourly?: {
    time?: string[];
    precipitation?: number[];
  };
};

const weatherLabel = (
  point: WeatherPoint,
  kind: 'rain' | 'wind' | 'storm',
  amount: number,
  lang: 'en' | 'ta',
  date: string,
): { headline: string; body: string } => {
  const day = date.slice(0, 10);
  if (kind === 'rain') {
    return lang === 'en'
      ? {
          headline: `Heavy rain forecast for ${point.labelEn}`,
          body: `Up to ${Math.round(amount)} mm of rain is forecast on ${day}. Flooded ghat roads and landslides are possible. Carry rain gear and check road status before leaving.`,
        }
      : {
          headline: `${point.labelTa} பகுதியில் கனமழை எச்சரிக்கை`,
          body: `${day} அன்று ${Math.round(amount)} மி.மீ வரை மழை பெய்யக்கூடும். மலைச் சாலைகளில் வெள்ளம் மற்றும் நிலச்சரிவு ஏற்படலாம். புறப்படும் முன் சாலை நிலையைச் சரிபார்க்கவும்.`,
        };
  }
  if (kind === 'wind') {
    return lang === 'en'
      ? {
          headline: `Strong gusts forecast for ${point.labelEn}`,
          body: `Gusts up to ${Math.round(amount)} km/h are forecast on ${day}. Tree falls and two-wheeler instability are likely on exposed ghat sections.`,
        }
      : {
          headline: `${point.labelTa} பகுதியில் பலத்த காற்று எச்சரிக்கை`,
          body: `${day} அன்று ${Math.round(amount)} கி.மீ/மணி வரை காற்று வீசக்கூடும். மலைச் சாலைகளில் மரம் விழுதல் மற்றும் இருசக்கர வாகன நிலைத்தன்மை பாதிக்கப்படலாம்.`,
        };
  }
  return lang === 'en'
    ? {
        headline: `Thunderstorms forecast for ${point.labelEn}`,
        body: `Thunderstorms are forecast on ${day}. Avoid exposed viewpoints and ridge roads during lightning.`,
      }
    : {
        headline: `${point.labelTa} பகுதியில் இடியுடன் கூடிய மழை`,
        body: `${day} அன்று இடியுடன் கூடிய மழை பெய்யக்கூடும். மின்னல் நேரத்தில் திறந்தவெளி காட்சி முனைகள் மற்றும் முகடுச் சாலைகளைத் தவிர்க்கவும்.`,
      };
};

/** Fetches and stores one forecast point. Exported so a cold first load is fast. */
const ingestWeatherPoint = async (
  point: WeatherPoint,
  endpoint: string,
): Promise<number> => {
  const url = new URL(endpoint);
  url.searchParams.set('latitude', point.lat.toString());
  url.searchParams.set('longitude', point.lon.toString());
  url.searchParams.set(
    'daily',
    'precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,weather_code',
  );
  url.searchParams.set('timezone', 'Asia/Kolkata');
  url.searchParams.set('forecast_days', '2');

  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return 0;
  const data = (await response.json()) as OpenMeteoResponse;
  const dates = data.daily?.time ?? [];
  const rain = data.daily?.precipitation_sum ?? [];
  const gusts = data.daily?.wind_gusts_10m_max ?? [];
  const codes = data.daily?.weather_code ?? [];

  let inserted = 0;
  for (let index = 0; index < Math.min(dates.length, 2); index += 1) {
    const date = dates[index];
    if (!date) continue;
    const rainMm = Number(rain[index] ?? 0);
    const gustKmh = Number(gusts[index] ?? 0);
    const code = Number(codes[index] ?? 0);

    let severity: 'RED' | 'AMBER' | null = null;
    let category: 'FLOOD' | 'SEVERE_WEATHER' = 'SEVERE_WEATHER';
    let kind: 'rain' | 'wind' | 'storm' = 'rain';

    if (rainMm >= 115) {
      severity = 'RED';
      category = 'FLOOD';
      kind = 'rain';
    } else if (rainMm >= 64.5) {
      severity = 'AMBER';
      category = 'FLOOD';
      kind = 'rain';
    } else if (gustKmh >= 60) {
      severity = 'AMBER';
      kind = 'wind';
    } else if ([95, 96, 99].includes(code) && rainMm >= 20) {
      severity = 'AMBER';
      kind = 'storm';
    }
    if (!severity) continue;

    const en = weatherLabel(point, kind, kind === 'wind' ? gustKmh : rainMm, 'en', date);
    const ta = weatherLabel(point, kind, kind === 'wind' ? gustKmh : rainMm, 'ta', date);
    const startsAt = `${date}T00:00:00+05:30`;
    const endsAt = new Date(Date.parse(startsAt) + 30 * 3_600_000).toISOString();

    const written = await upsertSafetyAlert({
      externalKey: `weather:${point.slug}:${date}:${category}`,
      sourceKey: 'open-meteo',
      sourceKind: 'WEATHER',
      sourceName: 'Open-Meteo forecast',
      sourceUrl: 'https://open-meteo.com/',
      headlineEn: en.headline,
      headlineTa: ta.headline,
      bodyEn: en.body,
      bodyTa: ta.body,
      severity,
      category,
      scope: 'AREA',
      lat: point.lat,
      lon: point.lon,
      areaLabel: point.labelEn,
      geohash5: '',
      radiusM: Math.max(impactRadiusM(category), 25_000),
      startsAt,
      endsAt,
      verified: false,
      raw: { rainMm, gustKmh, code, date, point: point.slug },
    });
    if (written?.inserted) inserted += 1;
  }
  return inserted;
};

export const ingestWeather = async (): Promise<AlertIngestSourceResult> => {
  const points = parseWeatherPoints(env.ALERT_WEATHER_POINTS);
  const endpoint = `${env.OPEN_METEO_API_BASE.replace(/\/$/, '')}/forecast`;
  let inserted = 0;
  let scanned = 0;
  let succeeded = 0;
  let lastError: string | undefined;

  try {
    for (let index = 0; index < points.length; index += 4) {
      const batch = points.slice(index, index + 4);
      const counts = await Promise.all(
        batch.map(async (point) => {
          try {
            const count = await ingestWeatherPoint(point, endpoint);
            succeeded += 1;
            return count;
          } catch (error) {
            lastError = error instanceof Error ? error.message : 'weather fetch failed';
            return 0;
          }
        }),
      );
      scanned += batch.length;
      inserted += counts.reduce((total, count) => total + count, 0);
    }

    if (points.length > 0 && succeeded === 0) {
      throw new Error(lastError ?? 'All weather point fetches failed');
    }

    await markAlertSource({
      key: 'open-meteo',
      kind: 'WEATHER',
      name: 'Open-Meteo forecast',
      url: 'https://open-meteo.com/',
      status: 'OK',
    });
    return { key: 'open-meteo', status: 'OK', inserted, scanned };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error';
    await markAlertSource({
      key: 'open-meteo',
      kind: 'WEATHER',
      name: 'Open-Meteo forecast',
      url: 'https://open-meteo.com/',
      status: 'FAILED',
      error: message.slice(0, 400),
    });
    return { key: 'open-meteo', status: 'FAILED', inserted, scanned, error: message };
  }
};

/** News search is optional; it costs a Firecrawl credit, so it is gated by refresh. */
const ingestFirecrawlNews = async (
  gazetteer: GazetteerEntry[],
): Promise<AlertIngestSourceResult | null> => {
  if (!env.ALERT_FIRECRAWL_ENABLED || !env.FIRECRAWL_API_KEY) return null;

  const { firecrawlSearch } = await import('@/lib/social/firecrawl');
  const queries = [
    'Coimbatore Valparai ghat road landslide flood road closed',
    'Nilgiris Anaikatti elephant road blockade',
    'Tamil Nadu Coimbatore heavy rain weather warning',
  ].slice(0, env.ALERT_MAX_NEWS_PER_RUN > 0 ? 3 : 0);

  let inserted = 0;
  let scanned = 0;
  try {
    for (const query of queries) {
      const result = await firecrawlSearch({
        query,
        limit: 6,
        sources: ['news'],
        location: 'India',
        timeoutMs: 10_000,
      });
      if (!result.ok) {
        throw new Error(result.error ?? 'Firecrawl news search failed');
      }
      for (const item of result.news.slice(0, 6)) {
        scanned += 1;
        const title = item.title?.trim();
        const url = item.url?.trim();
        if (!title || !url) continue;
        const description = item.description ?? '';
        const classification = classifyAlertText(`${title} ${description}`, 'NEWS');
        if (classification.category === 'OTHER' || classification.severity === 'GREEN') continue;

        const mentionText = `${title} ${description}`;
        const matched = matchGazetteer(mentionText, gazetteer);
        const hint = matched ? null : matchAreaHint(mentionText);
        if (!matched && !hint) continue;
        const lat = matched?.lat ?? hint?.lat;
        const lon = matched?.lon ?? hint?.lon;
        if (lat == null || lon == null) continue;

        const startsAt = new Date().toISOString();
        const endsAt = new Date(
          Date.now() +
            expiryHours(classification.severity, classification.category) * 3_600_000,
        ).toISOString();
        const written = await upsertSafetyAlert({
          externalKey: `news:${hashKey(url)}`,
          sourceKey: 'firecrawl-news',
          sourceKind: 'NEWS',
          sourceName: 'Publisher news search',
          sourceUrl: url,
          headlineEn: title,
          headlineTa: '',
          bodyEn: description.slice(0, 700),
          bodyTa: '',
          severity: classification.severity,
          category: classification.category,
          scope: 'POINT',
          lat,
          lon,
          areaLabel: matched?.nameEn ?? hint?.label ?? null,
          geohash5: '',
          radiusM: impactRadiusM(classification.category),
          startsAt,
          endsAt,
          verified: false,
          raw: { query, matched: classification.matched, url },
        });
        if (written?.inserted) inserted += 1;
      }
    }
    await markAlertSource({
      key: 'firecrawl-news',
      kind: 'NEWS',
      name: 'Publisher news search',
      url: null,
      status: 'OK',
    });
    return { key: 'firecrawl-news', status: 'OK', inserted, scanned };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error';
    await markAlertSource({
      key: 'firecrawl-news',
      kind: 'NEWS',
      name: 'Publisher news search',
      url: null,
      status: 'FAILED',
      error: message.slice(0, 400),
    });
    return { key: 'firecrawl-news', status: 'FAILED', inserted, scanned, error: message };
  }
};

const splitFeeds = (raw: string): string[] =>
  raw
    .split(',')
    .map((feed) => feed.trim())
    .filter((feed) => /^https?:\/\//i.test(feed));

/**
 * Runs the full alert sweep. Each source is independent: one dead publisher RSS
 * feed must never stop weather or official advisories from landing.
 */
export const ingestAlerts = async (options: { force?: boolean } = {}): Promise<AlertIngestResult> => {
  const startedAt = new Date();
  const sources: AlertIngestSourceResult[] = [];

  const gazetteer = await getAlertGazetteer();

  const weatherLast = await getSourceLastChecked('open-meteo');
  const weatherDue =
    options.force ||
    !weatherLast ||
    Date.now() - Date.parse(weatherLast) >= env.ALERT_WEATHER_REFRESH_MINUTES * 60_000;
  if (weatherDue) {
    sources.push(await ingestWeather());
  } else {
    sources.push({ key: 'open-meteo', status: 'SKIPPED', inserted: 0, scanned: 0 });
  }

  const newsLast = await getSourceLastChecked('firecrawl:news');
  const newsDue =
    options.force ||
    !newsLast ||
    Date.now() - Date.parse(newsLast) >= env.ALERT_NEWS_REFRESH_MINUTES * 60_000;
  if (newsDue) {
    const officialFeeds = splitFeeds(env.ALERT_OFFICIAL_FEEDS);
    if (officialFeeds.length > 0) {
      sources.push(
        ...(await ingestRssSources({ feeds: officialFeeds, kind: 'OFFICIAL', gazetteer })),
      );
    }
    const newsFeeds = splitFeeds(env.ALERT_RSS_FEEDS);
    if (newsFeeds.length > 0) {
      sources.push(...(await ingestRssSources({ feeds: newsFeeds, kind: 'NEWS', gazetteer })));
    }
    const firecrawl = await ingestFirecrawlNews(gazetteer);
    if (firecrawl) sources.push(firecrawl);
    await markAlertSource({
      key: 'firecrawl:news',
      kind: 'NEWS',
      name: 'News sweep marker',
      url: null,
      status: 'OK',
    });
  } else {
    sources.push({ key: 'news-sweep', status: 'SKIPPED', inserted: 0, scanned: 0 });
  }

  const inserted = sources.reduce((total, source) => total + source.inserted, 0);
  const finishedAt = new Date();
  return {
    ok: sources.some((source) => source.status === 'OK') || sources.every((source) => source.status === 'SKIPPED'),
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    inserted,
    updated: 0,
    sources,
  };
};

/** Exported for the API refresh route, which wants the radius-aware subset only. */
export const nearestWeatherPoint = (
  lat: number,
  lon: number,
): WeatherPoint | null => {
  let best: WeatherPoint | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const point of parseWeatherPoints(env.ALERT_WEATHER_POINTS)) {
    const distance = haversineMeters({ lat, lon }, point);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = point;
    }
  }
  return best;
};
