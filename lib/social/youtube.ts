import { env } from '@/lib/env';
import { extractHashtags, extractMentionedLocations } from './instagram';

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
  source: 'youtube_api' | 'firecrawl_oembed';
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
        mentionedLocations: extractMentionedLocations(combined),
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
 * or automatic Firecrawl + YouTube oEmbed fallback when no YouTube Data API key is configured.
 */
export async function discoverYouTubeVideos(options: {
  query?: string;
  limit?: number;
} = {}): Promise<{ items: YouTubeRecommendationItem[]; mode: 'youtube_api' | 'firecrawl_oembed' | 'none' }> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 15);
  const rawQuery = options.query?.trim() || 'Coimbatore waterfalls Valparai Siruvani';
  const searchQuery = rawQuery.toLowerCase().includes('coimbatore')
    ? rawQuery
    : `${rawQuery} Coimbatore`;

  const official = await searchViaYouTubeDataApi(searchQuery, limit);
  if (official && official.length > 0) {
    return { items: official, mode: 'youtube_api' };
  }

  const fcKey = env.FIRECRAWL_API_KEY;
  if (!fcKey) {
    return { items: [], mode: 'none' };
  }

  try {
    const response = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fcKey}`,
      },
      body: JSON.stringify({
        query: `site:youtube.com/watch ${searchQuery}`,
        limit: limit + 3,
      }),
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });

    const data = (await response.json()) as {
      data?: Array<{ url?: string; title?: string; description?: string }>;
    };

    const rawEntries = (data.data ?? []).filter((d) => d.url && extractYouTubeVideoId(d.url));
    const unique = new Map<string, (typeof rawEntries)[number]>();
    for (const entry of rawEntries) {
      const vid = extractYouTubeVideoId(entry.url!);
      if (vid && !unique.has(vid)) unique.set(vid, entry);
    }

    const selected = Array.from(unique.entries()).slice(0, limit);
    const items = await Promise.all(
      selected.map(async ([videoId, entry]) => {
        const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
        const oembed = await fetchYouTubeOEmbed(watchUrl);
        const title = oembed?.title || entry.title || 'YouTube travel video';
        const description = entry.description || '';
        const combined = `${title} ${description}`;

        return {
          videoId,
          url: watchUrl,
          title,
          channelTitle: oembed?.author_name || 'YouTube',
          description,
          thumbnailUrl:
            oembed?.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          mentionedLocations: extractMentionedLocations(combined),
          hashtags: extractHashtags(combined),
          source: 'firecrawl_oembed' as const,
        };
      }),
    );

    return { items, mode: 'firecrawl_oembed' };
  } catch {
    return { items: [], mode: 'firecrawl_oembed' };
  }
}
