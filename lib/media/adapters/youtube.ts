import { env } from '@/lib/env';
import { firecrawlSearch, hasFirecrawl } from '@/lib/social/firecrawl';
import { getYouTubeApiKey } from '@/lib/social/credentials';
import { isTourismSocialContent } from '@/lib/social/tourism';
import { searchYouTubePublic } from '@/lib/social/youtube-public';
import {
  scYouTubeSearch,
  scYouTubeVideoInfo,
  hasScrapeCreators,
  type YouTubeVideo,
} from '@/lib/social/scrapecreators';
import {
  chooseLocationLabel,
  extractYouTubeVideoId,
  parseSocialDate,
  parseSocialStats,
} from '../normalize';
import type { AdapterContext, AdapterResult, DiscoveredMedia } from '../types';

type YouTubeSearchItem = {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    channelId?: string;
    channelTitle?: string;
    thumbnails?: Record<string, { url?: string; width?: number; height?: number }>;
  };
};

type YouTubeVideoItem = {
  id?: string;
  snippet?: YouTubeSearchItem['snippet'];
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  recordingDetails?: { location?: { latitude?: number; longitude?: number; altitude?: number } };
};

const asNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const quotedTerms = (terms: string[]): string =>
  terms
    .map((term) => term.replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((term) => term.length >= 3)
    .map((term) => `"${term}"`)
    .join(' OR ');

const thumbFromSnippet = (
  snippet: YouTubeSearchItem['snippet'] | undefined,
): string | null => {
  const thumbs = snippet?.thumbnails;
  return (
    thumbs?.maxres?.url ??
    thumbs?.high?.url ??
    thumbs?.medium?.url ??
    thumbs?.default?.url ??
    null
  );
};

const searchTermFor = (context: AdapterContext, query: string): string => query;

async function discoverYouTubeOfficial(context: AdapterContext): Promise<AdapterResult> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    return { items: [], mode: 'official', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const terms = context.terms.slice(0, 3);
  const radiusKm = Math.max(1, Math.min(1_000, Math.ceil(context.radiusM / 1000)));
  const videoIds = new Set<string>();
  const snippets = new Map<string, YouTubeSearchItem['snippet']>();

  for (const term of terms) {
    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      q: searchTermFor(context, term),
      maxResults: String(Math.min(10, context.limit)),
      order: 'relevance',
      location: `${context.center.lat},${context.center.lon}`,
      locationRadius: `${radiusKm}km`,
      regionCode: 'IN',
      relevanceLanguage: 'en',
      key: apiKey,
    });
    try {
      const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      });
      const payload = (await response.json()) as {
        items?: YouTubeSearchItem[];
        error?: { message?: string };
      };
      if (!response.ok || payload.error) {
        errors.push(`YouTube search "${term}": ${payload.error?.message ?? `HTTP ${response.status}`}`);
        continue;
      }
      for (const item of payload.items ?? []) {
        const id = item.id?.videoId;
        if (!id) continue;
        videoIds.add(id);
        snippets.set(id, item.snippet);
      }
    } catch (error) {
      errors.push(`YouTube search "${term}": ${error instanceof Error ? error.message : 'failed'}`);
    }
  }

  if (videoIds.size === 0) {
    return { items: [], mode: 'official', configured: true, errors };
  }

  const ids = [...videoIds].slice(0, 50);
  const detailsParams = new URLSearchParams({
    part: 'snippet,statistics,recordingDetails',
    id: ids.join(','),
    key: apiKey,
  });

  let details: YouTubeVideoItem[] = [];
  try {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${detailsParams.toString()}`,
      { cache: 'no-store', signal: AbortSignal.timeout(20_000) },
    );
    const payload = (await response.json()) as {
      items?: YouTubeVideoItem[];
      error?: { message?: string };
    };
    if (!response.ok || payload.error) {
      errors.push(`YouTube video details: ${payload.error?.message ?? `HTTP ${response.status}`}`);
    }
    details = payload.items ?? [];
  } catch (error) {
    errors.push(`YouTube video details: ${error instanceof Error ? error.message : 'failed'}`);
  }

  const items: DiscoveredMedia[] = [];
  for (const detail of details) {
    const id = detail.id;
    if (!id) continue;
    const snippet = detail.snippet ?? snippets.get(id);
    const title = snippet?.title ?? `YouTube video ${id}`;
    const description = snippet?.description ?? '';
    const text = `${title}\n${description}`;
    const lat = asNumber(detail.recordingDetails?.location?.latitude);
    const lon = asNumber(detail.recordingDetails?.location?.longitude);
    const label = chooseLocationLabel(text, null, context.knownLabels);

    items.push({
      platform: 'YOUTUBE',
      platformId: id,
      mediaType: 'VIDEO',
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: thumbFromSnippet(snippet),
      caption: description || title,
      authorHandle: snippet?.channelTitle ?? null,
      authorUrl: snippet?.channelId
        ? `https://www.youtube.com/channel/${snippet.channelId}`
        : null,
      locationLabel: label,
      locationPlatformId: null,
      locationSource: lat !== null && lon !== null ? 'PLATFORM_TAG' : 'CAPTION_MENTION',
      lat,
      lon,
      geoPrecision: lat !== null && lon !== null ? 'EXACT' : 'APPROX',
      engagement: {
        views: asNumber(detail.statistics?.viewCount) ?? undefined,
        likes: asNumber(detail.statistics?.likeCount) ?? undefined,
        comments: asNumber(detail.statistics?.commentCount) ?? undefined,
      },
      postedAt: snippet?.publishedAt ? new Date(snippet.publishedAt) : null,
      raw: {
        ...(detail as unknown as Record<string, unknown>),
        title,
        description,
      },
      discoveryQuery: terms[0],
      discoveryRadiusM: context.radiusM,
    });
  }

  return { items: items.slice(0, context.limit), mode: 'official', configured: true, errors };
}

interface OEmbedPayload {
  title?: string;
  author_name?: string;
  author_url?: string;
  thumbnail_url?: string;
}

async function discoverYouTubeScrapeCreators(context: AdapterContext): Promise<AdapterResult> {
  if (!hasScrapeCreators()) {
    return { items: [], mode: 'scrapecreators', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const terms = context.terms.slice(0, 4);
  const queries = terms.map((term) => term.replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim());

  const found = new Map<string, { url: string; title?: string; description?: string }>();

  for (const query of queries) {
    const search = await scYouTubeSearch(query, {
      limit: Math.min(12, context.limit),
      includeTranscript: false,
    });
    if (!search.ok) {
      errors.push(search.error ?? 'ScrapeCreators YouTube search failed.');
      continue;
    }

    for (const video of search.data?.videos ?? []) {
      const id = video.id;
      if (!id || found.has(id)) continue;
      found.set(id, { url: video.url, title: video.title, description: video.description });
    }
  }

  const items: DiscoveredMedia[] = [];
  for (const [id, result] of [...found.entries()].slice(0, Math.min(context.limit, 8))) {
    // Get full video info for better engagement, thumbnails, transcripts
    const full = await scYouTubeVideoInfo(result.url, {
      includeTranscript: env.SCRAPECREATORS_TRANSCRIPTS_ENABLED,
    });

    let video: YouTubeVideo | undefined;
    if (full.ok && full.data) {
      video = full.data;
    } else {
      // Fallback to search result
      video = {
        id,
        url: result.url,
        title: result.title,
        description: result.description,
        published_at: undefined,
        view_count: undefined,
        like_count: undefined,
        comment_count: undefined,
        channel: undefined,
        thumbnails: undefined,
        transcript: undefined,
      };
    }

    const title = video.title ?? `YouTube video ${id}`;
    const description = video.description ?? '';
    const text = `${title}\n${description}`;
    const label = chooseLocationLabel(text, null, context.knownLabels);
    const stats = video.view_count || video.like_count || video.comment_count ? undefined : parseSocialStats(text);

    const thumb = video.thumbnails?.maxres?.url ??
      video.thumbnails?.high?.url ??
      video.thumbnails?.medium?.url ??
      video.thumbnails?.default?.url ??
      null;

    items.push({
      platform: 'YOUTUBE',
      platformId: id,
      mediaType: 'VIDEO',
      url: video.url ?? `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: thumb,
      caption: description || title,
      authorHandle: video.channel?.title ?? null,
      authorUrl: video.channel?.url ?? null,
      locationLabel: label,
      locationPlatformId: null,
      locationSource: 'CAPTION_MENTION',
      lat: null,
      lon: null,
      geoPrecision: 'UNKNOWN',
      engagement: {
        views: video.view_count ?? stats?.views ?? 0,
        likes: video.like_count ?? stats?.likes ?? 0,
        comments: video.comment_count ?? stats?.comments ?? 0,
      },
      postedAt: video.published_at ? new Date(video.published_at) : parseSocialDate(text),
      raw: {
        source: 'scrapecreators_search+video',
        title,
        description,
        channel: video.channel ?? null,
        transcript: video.transcript ?? null,
      },
      discoveryQuery: terms[0],
      discoveryRadiusM: context.radiusM,
    });
  }

  return {
    items: items.slice(0, context.limit),
    mode: 'scrapecreators',
    configured: true,
    errors,
  };
}

async function discoverYouTubeFirecrawl(context: AdapterContext): Promise<AdapterResult> {
  if (!hasFirecrawl()) {
    return { items: [], mode: 'firecrawl_oembed', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const terms = context.terms.slice(0, 4);
  const queries = [
    `site:youtube.com/watch (${quotedTerms(terms)})`,
    `site:youtube.com/shorts (${quotedTerms(terms)})`,
  ];
  const found = new Map<string, { url: string; title?: string; description?: string }>();

  for (const query of queries) {
    const search = await firecrawlSearch({
      query,
      limit: Math.min(12, context.limit),
      sources: ['web'],
      location: 'India',
    });
    if (!search.ok) {
      errors.push(search.error ?? 'Firecrawl YouTube search failed.');
      continue;
    }
    for (const result of search.web) {
      const id = extractYouTubeVideoId(result.url);
      if (!id || found.has(id)) continue;
      found.set(id, { url: result.url, title: result.title, description: result.description });
    }
  }

  const items: DiscoveredMedia[] = [];
  for (const [id, result] of [...found.entries()].slice(0, Math.min(context.limit, 8))) {
    let oembed: OEmbedPayload = {};
    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`,
        { cache: 'no-store', signal: AbortSignal.timeout(10_000) },
      );
      if (response.ok) oembed = (await response.json()) as OEmbedPayload;
    } catch {
      // Keep the search-derived title/thumbnail if oEmbed is unavailable.
    }

    const title = oembed.title ?? result.title ?? `YouTube video ${id}`;
    const text = `${title}\n${result.description ?? ''}`;
    const stats = parseSocialStats(text);
    const label = chooseLocationLabel(text, null, context.knownLabels);

    items.push({
      platform: 'YOUTUBE',
      platformId: id,
      mediaType: 'VIDEO',
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: oembed.thumbnail_url ?? null,
      caption: result.description ?? title,
      authorHandle: oembed.author_name ?? null,
      authorUrl: oembed.author_url ?? null,
      locationLabel: label,
      locationPlatformId: null,
      locationSource: 'CAPTION_MENTION',
      lat: null,
      lon: null,
      geoPrecision: 'UNKNOWN',
      engagement: {
        views: stats.views,
        likes: stats.likes,
        comments: stats.comments,
      },
      postedAt: stats.postedAt ?? parseSocialDate(text),
      raw: {
        source: 'firecrawl_search+oembed',
        title,
        description: result.description ?? null,
        ...oembed,
      },
      discoveryQuery: terms[0],
      discoveryRadiusM: context.radiusM,
    });
  }

  return {
    items: items.slice(0, context.limit),
    mode: 'firecrawl_oembed',
    configured: true,
    errors,
  };
}

async function discoverYouTubePublic(context: AdapterContext): Promise<AdapterResult> {
  const terms = context.terms.slice(0, 3);
  const queries = terms.length > 0 ? terms : ['Coimbatore tourism'];
  const results = await Promise.all(
    queries.map((query) => searchYouTubePublic(query, Math.min(context.limit, 8))),
  );
  const seen = new Set<string>();
  const videos = results
    .flat()
    .filter((video) => {
      if (seen.has(video.videoId)) return false;
      seen.add(video.videoId);
      return true;
    })
    .filter((video) => isTourismSocialContent(`${video.title} ${video.description}`));

  if (videos.length === 0) {
    return { items: [], mode: 'firecrawl_oembed', configured: true, errors: [] };
  }

  const items: DiscoveredMedia[] = videos.map((video) => {
    const text = `${video.title}\n${video.description}`;
    const label = chooseLocationLabel(text, null, context.knownLabels);
    return {
      platform: 'YOUTUBE',
      platformId: video.videoId,
      mediaType: 'VIDEO',
      url: video.url,
      thumbnailUrl: video.thumbnailUrl,
      caption: video.description || video.title,
      authorHandle: video.channelTitle,
      authorUrl: video.channelUrl,
      locationLabel: label,
      locationPlatformId: null,
      locationSource: 'CAPTION_MENTION',
      lat: null,
      lon: null,
      geoPrecision: 'UNKNOWN',
      engagement: {
        views: video.views,
      },
      postedAt: parseSocialDate(text),
      raw: {
        source: 'youtube_public_search',
        title: video.title,
        description: video.description,
      },
      discoveryQuery: terms[0] ?? queries[0],
      discoveryRadiusM: context.radiusM,
    };
  });

  return {
    items: items.slice(0, context.limit),
    mode: 'firecrawl_oembed',
    configured: true,
    errors: [],
  };
}

/** Official YouTube Data API first; ScrapeCreators second; public search and Firecrawl fallback. */
export async function discoverYouTube(context: AdapterContext): Promise<AdapterResult> {
  const official = await discoverYouTubeOfficial(context);
  if (official.items.length > 0) return official;

  const scrapeCreators = await discoverYouTubeScrapeCreators(context);
  if (scrapeCreators.items.length > 0 || scrapeCreators.configured) {
    return {
      ...scrapeCreators,
      errors: [...official.errors, ...scrapeCreators.errors],
    };
  }

  const publicResult = await discoverYouTubePublic(context);
  if (publicResult.items.length > 0) return publicResult;

  const firecrawl = await discoverYouTubeFirecrawl(context);
  return {
    ...firecrawl,
    errors: [...official.errors, ...scrapeCreators.errors, ...firecrawl.errors],
  };
}
