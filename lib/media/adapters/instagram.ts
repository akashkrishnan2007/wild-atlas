import { firecrawlScrape, firecrawlSearch, hasFirecrawl } from '@/lib/social/firecrawl';
import { getInstagramAuth } from '@/lib/social/credentials';
import {
  chooseLocationLabel,
  extractAuthorHandle,
  extractInstagramShortcode,
  inferAccessHint,
  inferOwnership,
  normalizeName,
  parseSocialStats,
} from '../normalize';
import type { AdapterContext, AdapterResult, DiscoveredMedia } from '../types';

const GRAPH = 'https://graph.facebook.com/v21.0';

interface GraphError {
  message?: string;
}

async function graphGet<T>(
  path: string,
  params: Record<string, string>,
): Promise<{ data?: T; error?: GraphError; paging?: unknown }> {
  const url = new URL(`${GRAPH}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  const payload = (await response.json()) as { data?: T; error?: GraphError };
  return payload;
}

type IgLocation = {
  id: string;
  name?: string;
  latitude?: number | string;
  longitude?: number | string;
  location?: { latitude?: number | string; longitude?: number | string };
};

type IgMedia = {
  id: string;
  caption?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  username?: string;
  like_count?: number;
  comments_count?: number;
  children?: { data?: Array<{ media_type?: string; media_url?: string; thumbnail_url?: string }> };
};

const asNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Instagram serves the public post/reel cover through this endpoint without
 * an access token. It is used when Firecrawl's Instagram provider does not
 * expose an og:image.
 */
const instagramThumbnail = (shortcode: string): string =>
  `https://www.instagram.com/p/${shortcode}/media/?size=l`;

const instagramMediaType = (value: string | undefined): DiscoveredMedia['mediaType'] => {
  switch (value) {
    case 'VIDEO':
      return 'VIDEO';
    case 'CAROUSEL_ALBUM':
      return 'CAROUSEL';
    case 'IMAGE':
      return 'PHOTO';
    default:
      return 'PHOTO';
  }
};

async function discoverInstagramGraph(context: AdapterContext): Promise<AdapterResult> {
  const auth = await getInstagramAuth();
  if (!auth?.token || !auth.accountId) {
    return { items: [], mode: 'graph_api', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const items = new Map<string, DiscoveredMedia>();
  const locationTerms = (context.placeTerms.length > 0 ? context.placeTerms : context.terms).slice(0, 3);

  for (const term of locationTerms) {
    const search = await graphGet<IgLocation[]>('/ig_location/search', {
      user_id: auth.accountId,
      q: term,
      access_token: auth.token,
    });
    if (search.error) {
      errors.push(`Instagram location search "${term}": ${search.error.message ?? 'failed'}`);
      continue;
    }

    const locations = (search.data ?? []).slice(0, 3);
    for (const location of locations) {
      const lat = asNumber(location.latitude ?? location.location?.latitude);
      const lon = asNumber(location.longitude ?? location.location?.longitude);
      if (lat !== null && lon !== null) {
        const distance = Math.abs(lat - context.center.lat) + Math.abs(lon - context.center.lon);
        if (distance > (context.radiusM / 111_000) * 2.5) continue;
      }

      const media = await graphGet<IgMedia[]>(`/${location.id}/recent_media`, {
        user_id: auth.accountId,
        fields:
          'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,username,like_count,comments_count,children{media_type,media_url,thumbnail_url}',
        limit: String(Math.min(10, context.limit)),
        access_token: auth.token,
      });
      if (media.error) {
        errors.push(
          `Instagram recent media at "${location.name ?? location.id}": ${media.error.message ?? 'failed'}`,
        );
        continue;
      }

      for (const entry of media.data ?? []) {
        const shortcode = extractInstagramShortcode(entry.permalink ?? '') ?? entry.id;
        const caption = entry.caption ?? '';
        const firstChild = entry.children?.data?.[0];
        items.set(shortcode, {
          platform: 'INSTAGRAM',
          platformId: shortcode,
          mediaType: instagramMediaType(entry.media_type),
          url: entry.permalink ?? `https://www.instagram.com/p/${shortcode}/`,
          thumbnailUrl:
            entry.thumbnail_url ??
            entry.media_url ??
            firstChild?.thumbnail_url ??
            firstChild?.media_url ??
            instagramThumbnail(shortcode),
          caption,
          authorHandle: entry.username ?? null,
          authorUrl: entry.username ? `https://www.instagram.com/${entry.username}/` : null,
          locationLabel: location.name ?? term,
          locationPlatformId: location.id,
          locationSource: 'PLATFORM_TAG',
          lat,
          lon,
          geoPrecision: lat !== null && lon !== null ? 'EXACT' : 'APPROX',
          engagement: {
            likes: entry.like_count ?? 0,
            comments: entry.comments_count ?? 0,
          },
          postedAt: entry.timestamp ? new Date(entry.timestamp) : null,
          raw: entry as unknown as Record<string, unknown>,
        });
      }
    }
  }

  return {
    items: [...items.values()].slice(0, context.limit),
    mode: 'graph_api',
    configured: true,
    errors,
  };
}

const quotedTerms = (terms: string[]): string =>
  terms
    .map((term) => term.replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((term) => term.length >= 3)
    .map((term) => `"${term}"`)
    .join(' OR ');

async function discoverInstagramFirecrawl(context: AdapterContext): Promise<AdapterResult> {
  if (!hasFirecrawl()) {
    return { items: [], mode: 'firecrawl', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const terms = context.terms.slice(0, 4);
  const queries = [
    `site:instagram.com/reel (${quotedTerms(terms)})`,
    `site:instagram.com/p (${quotedTerms(terms)})`,
  ];

  const byShortcode = new Map<string, DiscoveredMedia>();

  for (const query of queries) {
    const search = await firecrawlSearch({
      query,
      limit: Math.min(12, context.limit),
      sources: ['web'],
      location: 'India',
    });
    if (!search.ok) {
      errors.push(search.error ?? 'Firecrawl Instagram search failed.');
      continue;
    }

    for (const result of search.web) {
      const shortcode = extractInstagramShortcode(result.url);
      if (!shortcode || byShortcode.has(shortcode)) continue;
      const text = `${result.title ?? ''}\n${result.description ?? ''}`.trim();
      const stats = parseSocialStats(text);
      const isReel = /\/reel\//i.test(result.url) || /\/tv\//i.test(result.url);
      const label = chooseLocationLabel(text, null, context.knownLabels);
      byShortcode.set(shortcode, {
        platform: 'INSTAGRAM',
        platformId: shortcode,
        mediaType: isReel ? 'REEL' : 'PHOTO',
        url: `https://www.instagram.com/${isReel ? 'reel' : 'p'}/${shortcode}/`,
        thumbnailUrl: instagramThumbnail(shortcode),
        caption: result.description ?? result.title ?? null,
        authorHandle: extractAuthorHandle(text),
        authorUrl: null,
        locationLabel: label,
        locationPlatformId: null,
        locationSource: 'CAPTION_MENTION',
        lat: null,
        lon: null,
        geoPrecision: 'UNKNOWN',
        engagement: {
          likes: stats.likes,
          comments: stats.comments,
          views: stats.views,
        },
        postedAt: stats.postedAt ?? null,
        raw: {
          source: 'firecrawl_search',
          query,
          title: result.title ?? null,
          description: result.description ?? null,
          accessHint: inferAccessHint(text),
          ownership: inferOwnership(text),
        },
        discoveryQuery: query,
        discoveryRadiusM: context.radiusM,
      });
    }
  }

  // Scrape the first few posts to get the full caption, engagement and date.
  const scrapeTargets = [...byShortcode.values()].slice(0, Math.max(0, context.maxScrapes));
  for (const item of scrapeTargets) {
    const scraped = await firecrawlScrape({ url: item.url, timeoutMs: 30_000 });
    if (!scraped.ok) {
      errors.push(scraped.error ?? `Instagram scrape failed for ${item.url}`);
      continue;
    }

    const markdown = scraped.markdown ?? '';
    const metadata = scraped.metadata ?? {};
    const text = `${markdown}\n${String(metadata.title ?? '')}\n${String(metadata.description ?? '')}`;
    const stats = parseSocialStats(text);
    const label = chooseLocationLabel(text, item.locationLabel, context.knownLabels);
    const ogImage =
      typeof metadata.ogImage === 'string'
        ? metadata.ogImage
        : typeof metadata.image === 'string'
          ? metadata.image
          : null;

    item.caption = markdown.slice(0, 1_800) || item.caption;
    item.locationLabel = label;
    item.authorHandle = extractAuthorHandle(markdown) ?? item.authorHandle;
    item.authorUrl = item.authorHandle ? `https://www.instagram.com/${item.authorHandle}/` : item.authorUrl;
    item.thumbnailUrl = ogImage ?? item.thumbnailUrl ?? instagramThumbnail(item.platformId);
    item.postedAt = stats.postedAt ?? item.postedAt;
    item.engagement = {
      likes: stats.likes ?? item.engagement.likes,
      comments: stats.comments ?? item.engagement.comments,
      views: stats.views ?? item.engagement.views,
    };
    if (/^#\s*Reel by/im.test(markdown)) item.mediaType = 'REEL';
    else if (/^#\s*Carousel/im.test(markdown)) item.mediaType = 'CAROUSEL';
    item.raw = {
      ...item.raw,
      source: 'firecrawl_search+scrape',
      markdown: markdown.slice(0, 4_000),
      scrapedTitle: metadata.title ?? null,
      scrapedDescription: metadata.description ?? null,
    };
  }

  return {
    items: [...byShortcode.values()]
      .sort((a, b) => {
        const scoreA = (a.engagement.likes ?? 0) + (a.engagement.views ?? 0) / 50;
        const scoreB = (b.engagement.likes ?? 0) + (b.engagement.views ?? 0) / 50;
        return scoreB - scoreA;
      })
      .slice(0, context.limit),
    mode: 'firecrawl',
    configured: true,
    errors,
  };
}

/**
 * Prefers the official Instagram Graph API when a Business account is
 * connected. Falls back to live Firecrawl search/scrape before app review.
 */
export async function discoverInstagram(context: AdapterContext): Promise<AdapterResult> {
  const graph = await discoverInstagramGraph(context);
  if (graph.items.length > 0 || graph.configured) return graph;

  const firecrawl = await discoverInstagramFirecrawl(context);
  return {
    ...firecrawl,
    errors: [...graph.errors, ...firecrawl.errors],
  };
}
