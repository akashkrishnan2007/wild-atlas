import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { place } from '@/db/schema/place';
import { signal, signalSource } from '@/db/schema/signals';
import type { SignalSource } from '@/db/schema/signals';
import { firecrawlSearch, hasFirecrawl } from '@/lib/social/firecrawl';
import {
  scRedditSearch,
  scInstagramReelsSearch,
  scFacebookProfileOrPosts,
  hasScrapeCreators,
} from '@/lib/social/scrapecreators';
import { parseSocialStats } from '@/lib/media/normalize';

export interface HarvestResult {
  source: SignalSource;
  signalsFound: number;
  signalsNew: number;
  errors: string[];
}

export { signalSource };
export type { SignalSource };

const RATE_LIMITS: Record<SignalSource, { perMinute: number; perDay: number }> = {
  YOUTUBE: { perMinute: 1, perDay: 100 },
  REDDIT: { perMinute: 30, perDay: 1000 },
  NEWS_RSS: { perMinute: 10, perDay: 500 },
  TAMIL_BLOG: { perMinute: 5, perDay: 200 },
  OSM_NOTES: { perMinute: 20, perDay: 1000 },
  WIKIMEDIA: { perMinute: 30, perDay: 5000 },
  INSTAGRAM_HASHTAG: { perMinute: 1, perDay: 30 },
  FACEBOOK_GROUP: { perMinute: 1, perDay: 50 },
  TIKTOK: { perMinute: 0, perDay: 0 },
  USER_SUBMISSION: { perMinute: 100, perDay: 10000 },
  WEB_SEARCH: { perMinute: 20, perDay: 500 },
};

type FirecrawlHarvest = { signalsFound: number; signalsNew: number; errors: string[] };

const EMPTY_HARVEST = (): FirecrawlHarvest => ({
  signalsFound: 0,
  signalsNew: 0,
  errors: [],
});

/**
 * Search terms are derived from the reviewed catalog at run time instead of a
 * hardcoded place list. Generic phrases only fill the remaining slots so the
 * Scout pipeline keeps working before any place is published.
 */
const GENERIC_DISCOVERY_TERMS = [
  'Coimbatore hidden places',
  'Coimbatore offbeat waterfalls',
  'Valparai hidden viewpoints',
];

const loadDynamicPlaceTerms = async (limit = 6): Promise<string[]> => {
  try {
    const rows = await db
      .select({ nameEn: place.nameEn })
      .from(place)
      .orderBy(sql`${place.updatedAt} DESC`)
      .limit(limit);

    return rows.map((row) => row.nameEn).filter(Boolean);
  } catch (error) {
    console.error(
      '[scout] could not load place terms:',
      error instanceof Error ? error.message : error,
    );
    return [];
  }
};

const dynamicQueries = async (suffixes: string[]): Promise<string[]> => {
  const [places, generic] = await Promise.all([
    loadDynamicPlaceTerms(),
    Promise.resolve(GENERIC_DISCOVERY_TERMS),
  ]);
  const terms = [...places, ...generic].slice(0, 8);
  const queries: string[] = [];
  for (const suffix of suffixes) {
    for (const term of terms) {
      queries.push(`${suffix} ${term}`);
    }
  }
  return queries;
};

const redditIdFromUrl = (url: string): string | null => {
  const match = url.match(/reddit\.com\/r\/[^/]+\/comments\/([A-Za-z0-9]+)/i);
  return match ? match[1] : null;
};

const instagramShortcodeFromUrl = (url: string): string | null => {
  const match = url.match(/instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
};

const facebookIdFromUrl = (url: string): string | null => {
  const match = url.match(/facebook\.com\/(?:[^/]+\/)?(?:posts|videos|photos)\/([A-Za-z0-9._-]+)/i);
  if (match) return match[1];
  const fallback = url.replace(/https?:\/\/[^/]+/i, '').replace(/[^A-Za-z0-9]+/g, '-');
  return fallback.replace(/^-+|-+$/g, '').slice(0, 200) || null;
};

const insertSignalIfNew = async (input: {
  source: SignalSource;
  sourceId: string;
  url: string;
  title?: string | null;
  rawText: string;
  publishedAt?: Date | null;
  engagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
    subscribers?: number;
  };
  geoHint?: {
    lat?: number;
    lon?: number;
    precision?: 'EXACT' | 'APPROX' | 'UNKNOWN';
    nameVariants?: string[];
    nearestSettlement?: string;
    district?: string;
  };
}): Promise<{ found: boolean; inserted: boolean }> => {
  const existing = await db
    .select({ id: signal.id })
    .from(signal)
    .where(sql`${signal.source} = ${input.source} AND ${signal.sourceId} = ${input.sourceId}`)
    .limit(1);

  if (existing.length > 0) return { found: true, inserted: false };

  const text = input.rawText.trim();
  if (!isCoimbatoreRegionContent(text)) return { found: true, inserted: false };

  await db.insert(signal).values({
    source: input.source,
    sourceId: input.sourceId,
    url: input.url,
    title: input.title ?? null,
    rawText: text,
    language: detectLanguage(text),
    publishedAt: input.publishedAt ?? new Date(),
    engagement: input.engagement ?? {},
    geoHint: input.geoHint ?? extractGeoHints(text),
    status: 'RAW',
  });

  return { found: true, inserted: true };
};

export async function harvestAllSources(): Promise<HarvestResult[]> {
  const results: HarvestResult[] = [];

  for (const source of getEnabledSources()) {
    try {
      const result = await harvestSource(source);
      results.push(result);
      console.log(
        `Harvested ${source}: ${result.signalsNew} new / ${result.signalsFound} total`,
      );
      await sleep(1_000);
    } catch (error) {
      console.error(`Harvest failed for ${source}:`, error);
      results.push({
        source,
        signalsFound: 0,
        signalsNew: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      });
    }
  }

  return results;
}

function getEnabledSources(): SignalSource[] {
  const sources: SignalSource[] = [];

  // One orchestrator entry runs every Firecrawl-backed harvester exactly once.
  if (hasFirecrawl()) sources.push('WEB_SEARCH');

  const ytKey = process.env.YOUTUBE_API_KEY;
  if (ytKey && !ytKey.startsWith('your_')) sources.push('YOUTUBE');
  if (process.env.NEWS_RSS_FEEDS) sources.push('NEWS_RSS');
  if (process.env.TAMIL_BLOG_SOURCES) sources.push('TAMIL_BLOG');
  sources.push('OSM_NOTES');

  // Facebook Group discovery via Firecrawl v2 (site:facebook.com searches)
  sources.push('FACEBOOK_GROUP');

  return sources;
}

// ===== FIRECRAWL-BACKED HARVESTERS =====

export async function harvestFirecrawlSources(): Promise<HarvestResult> {
  const results: HarvestResult = {
    source: 'WEB_SEARCH',
    signalsFound: 0,
    signalsNew: 0,
    errors: [],
  };

  // ScrapeCreators handles social (Reddit, Instagram, Facebook) - rich JSON with engagement
  if (hasScrapeCreators()) {
    for (const harvest of [
      harvestRedditViaScrapeCreators,
      harvestInstagramViaScrapeCreators,
      harvestFacebookViaScrapeCreators,
    ]) {
      try {
        const partial = await harvest();
        results.signalsFound += partial.signalsFound;
        results.signalsNew += partial.signalsNew;
        results.errors.push(...partial.errors);
      } catch (error) {
        results.errors.push(
          `ScrapeCreators harvest error: ${error instanceof Error ? error.message : 'Unknown'}`,
        );
      }
    }
  }

  // Firecrawl handles web search (official sites, news, blogs)
  if (hasFirecrawl()) {
    try {
      const partial = await harvestGoogleViaFirecrawl();
      results.signalsFound += partial.signalsFound;
      results.signalsNew += partial.signalsNew;
      results.errors.push(...partial.errors);
    } catch (error) {
      results.errors.push(
        `Firecrawl harvest error: ${error instanceof Error ? error.message : 'Unknown'}`,
      );
    }
  }

  if (!hasScrapeCreators() && !hasFirecrawl()) {
    results.errors.push('No ScrapeCreators or Firecrawl API key configured.');
  }

  return results;
}

// ===== SCRAPECREATORS-BACKED SOCIAL HARVESTERS =====

export async function harvestRedditViaScrapeCreators(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = await dynamicQueries(['site:reddit.com']);
  const terms = queries.slice(0, 2);

  for (const query of terms) {
    const search = await scRedditSearch(query, { limit: 10, includeComments: false });
    if (!search.ok) {
      result.errors.push(`ScrapeCreators Reddit "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const post of search.data?.posts ?? []) {
      const sourceId = redditIdFromUrl(post.url);
      if (!sourceId) continue;

      const text = `${post.title ?? ''} ${post.selftext ?? ''}`;
      if (!isCoimbatoreRegionContent(text)) continue;

      const engagement = {
        views: 0,
        likes: post.score ?? 0,
        comments: post.num_comments ?? 0,
        shares: 0,
      };

      const inserted = await insertSignalIfNew({
        source: 'REDDIT',
        sourceId,
        url: post.url,
        title: post.title,
        rawText: text,
        engagement,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

export async function harvestInstagramViaScrapeCreators(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = await dynamicQueries(['site:instagram.com/reel']);
  const terms = queries.slice(0, 2);

  for (const query of terms) {
    const search = await scInstagramReelsSearch(query, { limit: 10, includeTranscript: false });
    if (!search.ok) {
      result.errors.push(`ScrapeCreators Instagram "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const reel of search.data?.items ?? []) {
      const sourceId = reel.shortcode || reel.id;
      if (!sourceId) continue;

      const caption = reel.caption ?? '';
      const text = caption;
      if (!isCoimbatoreRegionContent(text)) continue;

      const engagement = {
        views: reel.view_count ?? reel.play_count ?? 0,
        likes: reel.like_count ?? 0,
        comments: reel.comment_count ?? 0,
        shares: 0,
      };

      const inserted = await insertSignalIfNew({
        source: 'INSTAGRAM_HASHTAG',
        sourceId,
        url: reel.url ?? `https://www.instagram.com/reel/${sourceId}/`,
        title: caption.split('\n')[0]?.slice(0, 120) || `Instagram #${query}`,
        rawText: text,
        engagement,
        geoHint: reel.location
          ? {
              lat: reel.location.lat,
              lon: reel.location.lng,
              precision: 'EXACT' as const,
              nameVariants: reel.location.name ? [reel.location.name] : undefined,
            }
          : undefined,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

export async function harvestFacebookViaScrapeCreators(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = await dynamicQueries(['site:facebook.com']);
  const terms = queries.slice(0, 2);

  for (const query of terms) {
    const search = await scFacebookProfileOrPosts(query, { limit: 10, includeTranscript: false });
    if (!search.ok) {
      result.errors.push(`ScrapeCreators Facebook "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const post of search.data?.posts ?? []) {
      if (!post.url) continue;
      const sourceId = facebookIdFromUrl(post.url);
      if (!sourceId) continue;

      const text = post.text ?? '';
      if (!isCoimbatoreRegionContent(text)) continue;

      const engagement = {
        views: post.video_views ?? 0,
        likes: post.reactions_count ?? 0,
        comments: post.comments_count ?? 0,
        shares: post.shares_count ?? 0,
      };

      const inserted = await insertSignalIfNew({
        source: 'FACEBOOK_GROUP',
        sourceId,
        url: post.url,
        title: text.slice(0, 120) || 'Facebook post',
        rawText: text,
        engagement,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

// ===== FIRECRAWL-BACKED HARVESTERS (Web Search Only) =====

export async function harvestRedditViaFirecrawl(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = await dynamicQueries(['site:reddit.com']);
  const terms = queries.slice(0, 2);

  for (const query of terms) {
    const search = await firecrawlSearch({ query, limit: 10, location: 'India' });
    if (!search.ok) {
      result.errors.push(`Firecrawl Reddit "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const entry of search.web) {
      const sourceId = redditIdFromUrl(entry.url);
      if (!sourceId) continue;

      const text = `${entry.title ?? ''} ${entry.description ?? ''}`;
      if (!isCoimbatoreRegionContent(text)) continue;

      const stats = parseSocialStats(text);
      const engagement = {
        views: 0,
        likes: stats.likes ?? 0,
        comments: stats.comments ?? 0,
        shares: 0,
      };

      const inserted = await insertSignalIfNew({
        source: 'REDDIT',
        sourceId,
        url: entry.url,
        title: entry.title,
        rawText: text,
        engagement,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

export async function harvestInstagramViaFirecrawl(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = await dynamicQueries(['site:instagram.com/reel']);
  const terms = queries.slice(0, 2);

  for (const query of terms) {
    const search = await firecrawlSearch({ query, limit: 10, location: 'India' });
    if (!search.ok) {
      result.errors.push(`Firecrawl Instagram "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const entry of search.web) {
      const sourceId = instagramShortcodeFromUrl(entry.url);
      if (!sourceId) continue;

      const text = `${entry.title ?? ''} ${entry.description ?? ''}`;
      if (!isCoimbatoreRegionContent(text)) continue;

      const stats = parseSocialStats(text);
      const engagement = {
        views: stats.views ?? 0,
        likes: stats.likes ?? 0,
        comments: stats.comments ?? 0,
        shares: 0,
      };

      const inserted = await insertSignalIfNew({
        source: 'INSTAGRAM_HASHTAG',
        sourceId,
        url: entry.url,
        title: entry.title,
        rawText: text,
        engagement,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

export async function harvestFacebookViaFirecrawl(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = await dynamicQueries(['site:facebook.com']);
  const terms = queries.slice(0, 2);

  for (const query of terms) {
    const search = await firecrawlSearch({ query, limit: 10, location: 'India' });
    if (!search.ok) {
      result.errors.push(`Firecrawl Facebook "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const entry of search.web) {
      if (!/facebook\.com/i.test(entry.url)) continue;
      const sourceId = facebookIdFromUrl(entry.url);
      if (!sourceId) continue;

      const text = `${entry.title ?? ''} ${entry.description ?? ''}`;
      if (!isCoimbatoreRegionContent(text)) continue;

      const stats = parseSocialStats(text);
      const engagement = {
        views: 0,
        likes: stats.likes ?? 0,
        comments: stats.comments ?? 0,
        shares: stats.shares ?? 0,
      };

      const inserted = await insertSignalIfNew({
        source: 'FACEBOOK_GROUP',
        sourceId,
        url: entry.url,
        title: entry.title,
        rawText: text,
        engagement,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

export async function harvestGoogleViaFirecrawl(): Promise<FirecrawlHarvest> {
  const result = EMPTY_HARVEST();
  const queries = (await dynamicQueries([''])).slice(0, 3);

  for (const query of queries) {
    const search = await firecrawlSearch({ query, limit: 10, location: 'India' });
    if (!search.ok) {
      result.errors.push(`Firecrawl web "${query}": ${search.error ?? 'search failed'}`);
      continue;
    }

    for (const entry of search.web) {
      const text = `${entry.title ?? ''} ${entry.description ?? ''}`;
      if (!isCoimbatoreRegionContent(text)) continue;

      const sourceId = entry.url.slice(0, 256);
      const inserted = await insertSignalIfNew({
        source: 'WEB_SEARCH',
        sourceId,
        url: entry.url,
        title: entry.title,
        rawText: text,
      });
      result.signalsFound += inserted.found ? 1 : 0;
      result.signalsNew += inserted.inserted ? 1 : 0;
    }
  }

  return result;
}

// ===== OFFICIAL SOURCES =====

export async function harvestYouTube(): Promise<HarvestResult> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return {
      source: 'YOUTUBE',
      signalsFound: 0,
      signalsNew: 0,
      errors: ['YOUTUBE_API_KEY is not configured.'],
    };
  }

  const terms = [
    ...(await loadDynamicPlaceTerms(5)),
    'Coimbatore waterfalls',
    'Valparai tourism',
  ].slice(0, 7);

  let signalsFound = 0;
  let signalsNew = 0;
  const errors: string[] = [];

  for (const term of terms) {
    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(term)}&type=video&maxResults=10&order=date&publishedAfter=${getISODateDaysAgo(90)}&key=${apiKey}`;

      const response = await fetch(url);
      const data = await response.json();

      if (data.error) {
        errors.push(`YouTube API error: ${data.error.message}`);
        continue;
      }

      for (const item of data.items ?? []) {
        const videoId = item.id?.videoId;
        if (!videoId) continue;
        signalsFound++;

        const snippet = item.snippet ?? {};
        const inserted = await insertSignalIfNew({
          source: 'YOUTUBE',
          sourceId: videoId,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          title: snippet.title,
          rawText: `${snippet.title ?? ''}\n\n${snippet.description ?? ''}`,
          publishedAt: snippet.publishedAt ? new Date(snippet.publishedAt) : null,
        });
        if (inserted.inserted) signalsNew++;
      }

      await sleep(100);
    } catch (error) {
      errors.push(
        `YouTube search "${term}": ${error instanceof Error ? error.message : 'Unknown'}`,
      );
    }
  }

  return { source: 'YOUTUBE', signalsFound, signalsNew, errors };
}

export async function harvestReddit(): Promise<HarvestResult> {
  const partial = await harvestRedditViaFirecrawl();
  return { source: 'REDDIT', ...partial };
}

export async function harvestNewsRSS(): Promise<HarvestResult> {
  const feedUrls = process.env.NEWS_RSS_FEEDS?.split(',') ?? [
    'https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss',
    'https://timesofindia.indiatimes.com/rssfeeds/2955841.cms',
    'https://www.dtnext.in/feeder/default.rss',
    'https://www.newindianexpress.com/states/tamil-nadu/rssfeed/?type=rss',
  ];

  let signalsFound = 0;
  let signalsNew = 0;
  const errors: string[] = [];

  for (const feedUrl of feedUrls) {
    try {
      const response = await fetch(feedUrl);
      const xml = await response.text();
      const items = parseRSS(xml);

      for (const item of items) {
        signalsFound++;
        const text = `${item.title} ${item.description ?? ''}`;
        if (!isCoimbatoreRegionContent(text)) continue;

        const inserted = await insertSignalIfNew({
          source: 'NEWS_RSS',
          sourceId: item.guid || item.link,
          url: item.link,
          title: item.title,
          rawText: text,
          publishedAt: item.pubDate ? new Date(item.pubDate) : null,
        });
        if (inserted.inserted) signalsNew++;
      }
    } catch (error) {
      errors.push(`RSS ${feedUrl}: ${error instanceof Error ? error.message : 'Unknown'}`);
    }
  }

  return { source: 'NEWS_RSS', signalsFound, signalsNew, errors };
}

export async function harvestTamilBlogs(): Promise<HarvestResult> {
  return { source: 'TAMIL_BLOG', signalsFound: 0, signalsNew: 0, errors: ['Not implemented'] };
}

export async function harvestOSMNotes(): Promise<HarvestResult> {
  const bbox = process.env.REGION_BBOX || '75.8,10.2,77.8,11.8';
  const [minLon, minLat, maxLon, maxLat] = bbox.split(',').map(Number);

  try {
    const url = `https://api.openstreetmap.org/api/0.6/notes.json?bbox=${minLon},${minLat},${maxLon},${maxLat}&limit=100`;
    const response = await fetch(url);
    const data = await response.json();

    let signalsFound = 0;
    let signalsNew = 0;

    for (const note of data.features ?? []) {
      signalsFound++;
      const noteId = String(note.properties.id);
      const text = (note.properties.comments ?? []).map((c: { text?: string }) => c.text ?? '').join(' ');
      if (!isCoimbatoreRegionContent(text)) continue;

      const inserted = await insertSignalIfNew({
        source: 'OSM_NOTES',
        sourceId: noteId,
        url: `https://www.openstreetmap.org/note/${noteId}`,
        title: `OSM Note: ${text.substring(0, 100)}`,
        rawText: text,
        publishedAt: note.properties.date_created ? new Date(note.properties.date_created) : null,
        geoHint: {
          lat: note.geometry.coordinates[1],
          lon: note.geometry.coordinates[0],
          precision: 'APPROX',
        },
      });
      if (inserted.inserted) signalsNew++;
    }

    return { source: 'OSM_NOTES', signalsFound, signalsNew, errors: [] };
  } catch (error) {
    return {
      source: 'OSM_NOTES',
      signalsFound: 0,
      signalsNew: 0,
      errors: [error instanceof Error ? error.message : 'Unknown'],
    };
  }
}

export async function harvestWikimedia(): Promise<HarvestResult> {
  return {
    source: 'WIKIMEDIA',
    signalsFound: 0,
    signalsNew: 0,
    errors: ['Used in scoring phase'],
  };
}

// ===== HELPERS =====

function getISODateDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function detectLanguage(text: string): 'en' | 'ta' | 'other' {
  const tamilChars = text.match(/[\u0B80-\u0BFF]/g)?.length ?? 0;
  const totalChars = text.replace(/\s/g, '').length;
  if (totalChars === 0) return 'en';
  const tamilRatio = tamilChars / totalChars;
  if (tamilRatio > 0.3) return 'ta';
  if (tamilRatio > 0.05) return 'other';
  return 'en';
}

function isCoimbatoreRegionContent(text: string): boolean {
  const keywords = [
    'coimbatore', 'kovai', 'valparai', 'pollachi', 'siruvani', 'anaimalai',
    'anaimudi', 'topslip', 'aliyar', 'thirumoorthy', 'monkey falls',
    'kovai kutralam', 'chinnakallar', 'sholayar', 'parambikulam',
    'முப்பாள்', 'வல்பாறை', 'சிறுவாணி', 'அனைமலை', 'பொள்ளாச்சி',
    'கோவை', 'மங்காளம்', 'அழியார்',
  ];

  const lowerText = text.toLowerCase();
  return keywords.some((keyword) => lowerText.includes(keyword.toLowerCase()));
}

function extractGeoHints(text: string): {
  lat?: number;
  lon?: number;
  precision?: 'EXACT' | 'APPROX' | 'UNKNOWN';
  nameVariants?: string[];
  nearestSettlement?: string;
  district?: string;
} {
  const coordPattern = /(\d{1,2}\.\d+)[,\s]+(\d{1,2}\.\d+)/;
  const coordMatch = text.match(coordPattern);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lon = Number(coordMatch[2]);
    if (lat >= 8 && lat <= 14 && lon >= 74 && lon <= 80) {
      return { lat, lon, precision: 'APPROX' };
    }
  }

  const knownPlaces = [
    'Siruvani', 'சிறுவாணி', 'Kovai Kutralam', 'Monkey Falls', 'மங்காளம்',
    'Thirumoorthy', 'திருமூர்த்தி', 'Chinnakallar', 'Valparai', 'வல்பாறை',
    'Pollachi', 'பொள்ளாச்சி', 'Anaimalai', 'Topslip', 'Aliyar', 'அழியார்',
    'Sholayar', 'Parambikulam',
  ];
  const nameVariants = knownPlaces.filter((name) =>
    text.toLowerCase().includes(name.toLowerCase()),
  );

  const settlements = [
    { name: 'Valparai', lat: 10.3272, lon: 76.9581 },
    { name: 'Pollachi', lat: 10.6589, lon: 77.0078 },
    { name: 'Coimbatore', lat: 11.0168, lon: 76.9558 },
    { name: 'Anaimalai', lat: 10.5833, lon: 76.9333 },
    { name: 'Mettupalayam', lat: 11.2977, lon: 76.9338 },
    { name: 'Kotagiri', lat: 11.4333, lon: 76.8667 },
  ];

  const nearestSettlement = settlements.find((settlement) =>
    text.toLowerCase().includes(settlement.name.toLowerCase()),
  )?.name;

  return {
    ...(nameVariants.length > 0 ? { nameVariants } : {}),
    ...(nearestSettlement ? { nearestSettlement } : {}),
    district: 'Coimbatore',
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Minimal RSS item parser shared by the news harvester.
type RssItem = {
  title: string;
  link: string;
  description?: string;
  pubDate?: string;
  guid?: string;
};

function parseRSS(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];

  for (const block of blocks) {
    const value = (tag: string): string | undefined => {
      const match = block.match(
        new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i'),
      );
      return match ? match[1].replace(/<[^>]+>/g, '').trim() : undefined;
    };

    const title = value('title');
    const link = value('link');
    if (!title || !link) continue;

    items.push({
      title,
      link,
      description: value('description'),
      pubDate: value('pubDate'),
      guid: value('guid'),
    });
  }

  return items;
}

export async function harvestSource(source: SignalSource): Promise<HarvestResult> {
  switch (source) {
    case 'WEB_SEARCH':
      return harvestFirecrawlSources();
    case 'REDDIT':
      return harvestReddit();
    case 'INSTAGRAM_HASHTAG':
      return { source, ...(await harvestInstagramViaFirecrawl()) };
    case 'FACEBOOK_GROUP':
      return { source, ...(await harvestFacebookViaFirecrawl()) };
    case 'YOUTUBE':
      return harvestYouTube();
    case 'NEWS_RSS':
      return harvestNewsRSS();
    case 'OSM_NOTES':
      return harvestOSMNotes();
    case 'WIKIMEDIA':
      return harvestWikimedia();
    case 'TAMIL_BLOG':
      return harvestTamilBlogs();
    default:
      return {
        source,
        signalsFound: 0,
        signalsNew: 0,
        errors: [`No harvester implemented for ${source}`],
      };
  }
}

export { RATE_LIMITS };
