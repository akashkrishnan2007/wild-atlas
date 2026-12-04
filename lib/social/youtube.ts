import { env } from '@/lib/env';
import { isTourismVideoTitle } from '@/lib/search/tourism';
import { firecrawlSearch, hasFirecrawl } from './firecrawl';
import { extractHashtags, extractMentionedLocations } from './instagram';
import { searchYouTubePublic } from './youtube-public';

export interface YouTubeRecommendationItem {
  videoId: string;
  url: string;
  title: string;
  channelTitle: string;
  description: string;
  thumbnailUrl?: string;
  views?: number;
  likes?: number;
  mentionedLocations: string[];
  hashtags: string[];
  source: 'youtube_api' | 'firecrawl_oembed' | 'public_search';
  publishedAt?: string;
}

export const hasValidYouTubeApiKey = (): boolean =>
  Boolean(env.YOUTUBE_API_KEY && !env.YOUTUBE_API_KEY.startsWith('your_'));

export const extractYouTubeVideoId = (url: string): string | null => {
  const watchMatch = url.match(/[?&]v=([A-Za-z0-9_-]{6,15})/);
  if (watchMatch?.[1]) return watchMatch[1];
  const shortMatch = url.match(/(?:youtu\.be|youtube\.com\/shorts)\/([A-Za-z0-9_-]{6,15})/);
  return shortMatch?.[1] ?? null;
};

async function fetchYouTubeOEmbed(
  videoUrl: string,
): Promise<{ title?: string; author_name?: string; thumbnail_url?: string } | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`,
      { signal: AbortSignal.timeout(4_000), cache: 'force-cache' },
    );
    if (!res.ok) return null;
    return (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
  } catch {
    return null;
  }
}

async function searchViaYouTubeDataApi(
  query: string,
  limit: number,
  knownLabels: string[] = [],
): Promise<YouTubeRecommendationItem[] | null> {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!hasValidYouTubeApiKey()) return null;

  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=${limit}&order=relevance&key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    const data = (await response.json()) as {
      error?: { message?: string };
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          description?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
        };
      }>;
    };

    if (!response.ok || data.error || !data.items) {
      return null;
    }

    const items: YouTubeRecommendationItem[] = [];
    for (const item of data.items) {
      const videoId = item.id?.videoId;
      if (!videoId || !item.snippet) continue;
      const title = item.snippet.title ?? 'Coimbatore travel video';
      const description = item.snippet.description ?? '';
      const combined = `${title} ${description}`;
      items.push({
        videoId,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        title,
        channelTitle: item.snippet.channelTitle ?? 'YouTube Creator',
        description,
        thumbnailUrl: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url,
        mentionedLocations: extractMentionedLocations(combined, knownLabels),
        hashtags: extractHashtags(combined),
        source: 'youtube_api',
        publishedAt: item.snippet.publishedAt,
      });
    }
    return items;
  } catch {
    return null;
  }
}

/**
 * Discovers relevant Coimbatore & Western Ghats YouTube videos via official YouTube Data API v3
 * or keyless public search / Firecrawl + oEmbed fallback.
 *
 * Multiple tourism-intent queries can be supplied so the search follows the
 * nearest tourist spots (and what they are famous for) instead of one generic
 * city query.
 */
export async function discoverYouTubeVideos(options: {
  query?: string;
  queries?: string[];
  knownLabels?: string[];
  limit?: number;
} = {}): Promise<{ items: YouTubeRecommendationItem[]; mode: 'youtube_api' | 'firecrawl_oembed' | 'none' }> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 15);
  const supplied = (options.queries?.length ? options.queries : [options.query])
    .map((query) => query?.trim())
    .filter((query): query is string => Boolean(query));
  const baseQueries = supplied.length > 0 ? supplied : ['Coimbatore waterfalls Valparai Siruvani'];
  const searchQueries = Array.from(
    new Set(
      baseQueries.map((rawQuery) =>
        /travel|tour|visit|falls|temple|hills|trip|tourism|famous|places? to visit/i.test(
          rawQuery,
        )
          ? rawQuery
          : `${rawQuery} tourism travel`,
      ),
    ),
  ).slice(0, 3);

  const officialLists = await Promise.all(
    searchQueries.map((query) => searchViaYouTubeDataApi(query, limit, options.knownLabels)),
  );
  const official = new Map<string, YouTubeRecommendationItem>();
  for (const list of officialLists) {
    for (const item of list ?? []) {
      if (!official.has(item.videoId)) official.set(item.videoId, item);
    }
  }
  const tourismOfficial = [...official.values()].filter((item) =>
    isTourismVideoTitle(`${item.title} ${item.description}`),
  );
  if (tourismOfficial.length > 0) {
    return { items: tourismOfficial.slice(0, limit), mode: 'youtube_api' };
  }

  const publicLists = await Promise.all(
    searchQueries.map((query) => searchYouTubePublic(query, limit + 3)),
  );
  const publicVideos = new Map<string, (typeof publicLists)[number][number]>();
  for (const list of publicLists) {
    for (const video of list) {
      if (!publicVideos.has(video.videoId)) publicVideos.set(video.videoId, video);
    }
  }
  const tourismVideos = [...publicVideos.values()].filter((video) =>
    isTourismVideoTitle(`${video.title} ${video.description}`),
  );
  if (tourismVideos.length > 0) {
    return {
      items: tourismVideos.slice(0, limit).map((v) => {
        const combined = `${v.title} ${v.description}`;
        return {
          videoId: v.videoId,
          url: v.url,
          title: v.title,
          channelTitle: v.channelTitle,
          description: v.description,
          thumbnailUrl: v.thumbnailUrl,
          views: v.views,
          mentionedLocations: extractMentionedLocations(combined, options.knownLabels),
          hashtags: extractHashtags(combined),
          source: 'firecrawl_oembed' as const,
        };
      }),
      mode: 'firecrawl_oembed',
    };
  }

  const fcKey = env.FIRECRAWL_API_KEY;
  if (!fcKey || !hasFirecrawl()) {
    return { items: [], mode: 'none' };
  }

  try {
    const rawEntries = new Map<
      string,
      { url: string; title?: string; description?: string }
    >();
    for (const searchQuery of searchQueries) {
      const search = await firecrawlSearch({
        query: `site:youtube.com/watch ${searchQuery}`,
        limit: limit + 3,
        sources: ['web'],
        location: 'India',
        timeoutMs: 20_000,
      });
      if (!search.ok) continue;
      for (const entry of search.web) {
        if (!entry.url) continue;
        const vid = extractYouTubeVideoId(entry.url);
        if (vid && !rawEntries.has(vid)) rawEntries.set(vid, entry);
      }
    }
    if (rawEntries.size === 0) {
      return { items: [], mode: 'firecrawl_oembed' };
    }

    const selected = [...rawEntries.entries()].slice(0, limit);
    const items = (
      await Promise.all(
        selected.map(async ([videoId, entry]) => {
          const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
          const oembed = await fetchYouTubeOEmbed(watchUrl);
          const title = oembed?.title || entry.title || 'YouTube travel video';
          const description = entry.description || '';
          if (!isTourismVideoTitle(`${title} ${description}`)) return null;
          const combined = `${title} ${description}`;

          return {
            videoId,
            url: watchUrl,
            title,
            channelTitle: oembed?.author_name || 'YouTube',
            description,
            thumbnailUrl:
              oembed?.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            mentionedLocations: extractMentionedLocations(combined, options.knownLabels),
            hashtags: extractHashtags(combined),
            source: 'firecrawl_oembed' as const,
          };
        }),
      )
    ).filter((item) => item !== null);

    return { items, mode: 'firecrawl_oembed' };
  } catch {
    return { items: [], mode: 'firecrawl_oembed' };
  }
}
