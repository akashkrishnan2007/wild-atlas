import { env } from '@/lib/env';

/**
 * ScrapeCreators client for social media JSON data.
 *
 * Provides typed access to Instagram Reels/Posts, Facebook Posts/Pages/Videos,
 * YouTube Videos/Transcripts, and Reddit Search/Comments.
 *
 * Mirrors the Firecrawl client patterns: in-memory TTL cache, in-flight deduplication,
 * AbortSignal.timeout, and graceful { ok: false, error } returns.
 */

const SCRAPE_BASE = (): string =>
  (env.SCRAPECREATORS_API_BASE || 'https://api.scrapecreators.com').replace(/\/+$/, '');

export const hasScrapeCreators = (): boolean => Boolean(env.SCRAPECREATORS_API_KEY);

const CACHE_TTL_MS = 10 * 60_000;
const FAILURE_TTL_MS = 60_000;
const callCache = new Map<string, { expiresAt: number; value: ScrapeCreatorsResponse<unknown> }>();
const inFlightCalls = new Map<string, Promise<ScrapeCreatorsResponse<unknown>>>();

export interface ScrapeCreatorsResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  creditsUsed?: number;
}

export interface InstagramReel {
  id: string;
  shortcode: string;
  url: string;
  caption?: string;
  like_count?: number;
  comment_count?: number;
  play_count?: number;
  view_count?: number;
  taken_at?: number;
  media_type?: number;
  media_url?: string;
  thumbnail_url?: string;
  user?: {
    pk?: string;
    username?: string;
    full_name?: string;
    profile_pic_url?: string;
  };
  location?: {
    pk?: string;
    name?: string;
    lat?: number;
    lng?: number;
  };
  transcript?: string;
  hashtags?: string[];
  mentioned_users?: string[];
}

export interface InstagramSearchResult {
  items: InstagramReel[];
  next_max_id?: string;
}

export interface FacebookPost {
  id: string;
  url: string;
  text?: string;
  created_time?: string;
  reactions_count?: number;
  comments_count?: number;
  shares_count?: number;
  video_views?: number;
  author?: {
    id?: string;
    name?: string;
    url?: string;
  };
  attachments?: Array<{
    type?: string;
    url?: string;
    title?: string;
    media?: { image?: { src?: string } };
  }>;
  transcript?: string;
}

export interface YouTubeVideo {
  id: string;
  url: string;
  title?: string;
  description?: string;
  published_at?: string;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  channel?: {
    id?: string;
    title?: string;
    url?: string;
  };
  thumbnails?: Record<string, { url?: string; width?: number; height?: number }>;
  transcript?: string;
}

export interface RedditPost {
  id: string;
  url: string;
  title?: string;
  selftext?: string;
  subreddit?: string;
  author?: string;
  created_utc?: number;
  score?: number;
  num_comments?: number;
  comments?: RedditComment[];
}

export interface RedditComment {
  id: string;
  body?: string;
  author?: string;
  created_utc?: number;
  score?: number;
  replies?: RedditComment[];
}

async function scFetch<T>(
  path: string,
  params: Record<string, string | number | boolean> = {},
  options: { timeoutMs?: number; ttlMs?: number } = {}
): Promise<ScrapeCreatorsResponse<T>> {
  const key = env.SCRAPECREATORS_API_KEY;
  const base = SCRAPE_BASE();
  const url = new URL(`${base}${path}`);

  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }

  const cacheKey = url.toString();
  const cached = callCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value as ScrapeCreatorsResponse<T>;

  const pending = inFlightCalls.get(cacheKey);
  if (pending) return pending as Promise<ScrapeCreatorsResponse<T>>;

  const request = (async (): Promise<ScrapeCreatorsResponse<T>> => {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'x-api-key': key,
          accept: 'application/json',
        },
        signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
        cache: 'no-store',
      });

      const payload = (await response.json()) as {
        success?: boolean;
        data?: T;
        error?: string;
        credits_used?: number;
      };

      if (!response.ok || payload.success === false) {
        const result: ScrapeCreatorsResponse<T> = {
          ok: false,
          creditsUsed: payload.credits_used,
          error: payload.error ?? `ScrapeCreators HTTP ${response.status}`,
        };
        callCache.set(cacheKey, {
          value: result as ScrapeCreatorsResponse<unknown>,
          expiresAt: Date.now() + FAILURE_TTL_MS,
        });
        return result;
      }

      const result: ScrapeCreatorsResponse<T> = {
        ok: true,
        // Some endpoints (Instagram reels search, Facebook search, YouTube,
        // Reddit) return their collection at the top level instead of under
        // `data`. Keep the full payload available so the typed wrappers below
        // can normalize both shapes.
        data: (payload.data ?? payload) as T,
        creditsUsed: payload.credits_used,
      };
      callCache.set(cacheKey, {
        value: result as ScrapeCreatorsResponse<unknown>,
        expiresAt: Date.now() + (options.ttlMs ?? CACHE_TTL_MS),
      });
      return result;
    } catch (error) {
      const result: ScrapeCreatorsResponse<T> = {
        ok: false,
        error: error instanceof Error ? error.message : 'ScrapeCreators request failed.',
      };
      callCache.set(cacheKey, {
        value: result as ScrapeCreatorsResponse<unknown>,
        expiresAt: Date.now() + FAILURE_TTL_MS,
      });
      return result;
    } finally {
      inFlightCalls.delete(cacheKey);
    }
  })();

  inFlightCalls.set(cacheKey, request);
  return request;
}

// ============ Raw response shapes & normalization ============
//
// ScrapeCreators is not uniform: collection endpoints return their array at
// the top level (`reels`, `videos`, `posts`) while detail endpoints return a
// flat object (no `data` wrapper). These helpers convert both into the typed
// shapes the adapters expect.

type RawOwner = {
  id?: string;
  pk?: string;
  username?: string;
  full_name?: string;
  profile_pic_url?: string;
};

type RawInstagramReel = {
  id?: string;
  shortcode?: string;
  __typename?: string;
  url?: string;
  caption?: string;
  thumbnail_src?: string;
  display_url?: string;
  video_url?: string;
  is_video?: boolean;
  product_type?: string;
  video_view_count?: number;
  video_play_count?: number;
  play_count?: number;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  taken_at?: string | number;
  taken_at_timestamp?: string | number;
  owner?: RawOwner;
  user?: RawOwner;
  location?: { pk?: string | number; name?: string; lat?: number; lng?: number } | null;
  hashtags?: string[];
  mentioned_users?: string[];
  transcript?: string;
  edge_media_to_caption?: { edges?: Array<{ node?: { text?: string } }> };
  edge_media_preview_like?: { count?: number };
  edge_media_to_parent_comment?: { count?: number };
  edge_media_preview_comment?: { count?: number };
};

const toIsoDate = (value: unknown): string | undefined => {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    const ms = value > 1_000_000_000_000 ? value : value * 1000;
    const date = new Date(ms);
    return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
  }
  if (typeof value === 'string' && value.trim()) {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      return toIsoDate(numeric);
    }
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
  }
  return undefined;
};

const toEpochSeconds = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 1_000_000_000_000 ? Math.floor(value / 1000) : Math.floor(value);
  }
  if (typeof value === 'string' && value.trim()) {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric > 1_000_000_000_000 ? Math.floor(numeric / 1000) : Math.floor(numeric);
    }
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return Math.floor(parsed / 1000);
  }
  return undefined;
};

const normalizeInstagramReel = (raw: RawInstagramReel): InstagramReel => {
  const owner = raw.owner ?? raw.user;
  const caption = raw.caption ?? raw.edge_media_to_caption?.edges?.[0]?.node?.text ?? '';
  const isVideo =
    raw.is_video === true ||
    raw.product_type === 'clips' ||
    raw.__typename === 'XDTGraphVideo' ||
    Boolean(raw.video_url);
  const shortcode = raw.shortcode ?? '';
  return {
    id: String(raw.id ?? shortcode),
    shortcode,
    url: raw.url ?? (shortcode ? `https://www.instagram.com/reel/${shortcode}/` : ''),
    caption,
    like_count: raw.like_count ?? raw.edge_media_preview_like?.count ?? 0,
    comment_count:
      raw.comment_count ??
      raw.edge_media_to_parent_comment?.count ??
      raw.edge_media_preview_comment?.count ??
      0,
    play_count: raw.play_count ?? raw.video_play_count ?? 0,
    view_count: raw.view_count ?? raw.video_view_count ?? 0,
    taken_at: toEpochSeconds(raw.taken_at ?? raw.taken_at_timestamp),
    media_type: isVideo ? 2 : 1,
    media_url: raw.video_url ?? raw.display_url,
    thumbnail_url: raw.thumbnail_src ?? raw.display_url,
    user: owner
      ? {
          pk: owner.pk ?? owner.id,
          username: owner.username,
          full_name: owner.full_name,
          profile_pic_url: owner.profile_pic_url,
        }
      : undefined,
    location: raw.location
      ? {
          pk: raw.location.pk !== undefined ? String(raw.location.pk) : undefined,
          name: raw.location.name,
          lat: raw.location.lat,
          lng: raw.location.lng,
        }
      : undefined,
    transcript: raw.transcript,
    hashtags: raw.hashtags,
    mentioned_users: raw.mentioned_users,
  };
};

type RawFacebookVideo = {
  id?: string;
  url?: string;
  title?: string;
  description?: string;
  thumbnail_url?: string;
  publish_time?: string | number;
  creation_time?: string | number;
  relative_time_text?: string;
  author?: { id?: string; name?: string; url?: string };
  reaction_count?: number;
  comment_count?: number;
  share_count?: number;
  view_count?: number;
  video_view_count?: number;
};

const parseCompactViews = (value: string | undefined): number | undefined => {
  if (!value) return undefined;
  const match = value.match(/([\d.,]+)\s*([KMB])?\s*views?/i);
  if (!match) return undefined;
  const base = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(base)) return undefined;
  const suffix = match[2]?.toUpperCase();
  const multiplier =
    suffix === 'K' ? 1_000 : suffix === 'M' ? 1_000_000 : suffix === 'B' ? 1_000_000_000 : 1;
  return Math.round(base * multiplier);
};

const normalizeFacebookVideo = (raw: RawFacebookVideo): FacebookPost => {
  const text = raw.description ?? raw.title ?? '';
  const thumbnail = raw.thumbnail_url;
  return {
    id: String(raw.id ?? ''),
    url: raw.url ?? '',
    text,
    created_time: toIsoDate(raw.publish_time ?? raw.creation_time),
    reactions_count: raw.reaction_count,
    comments_count: raw.comment_count,
    shares_count: raw.share_count,
    video_views:
      raw.video_view_count ?? raw.view_count ?? parseCompactViews(raw.relative_time_text),
    author: raw.author
      ? { id: raw.author.id, name: raw.author.name, url: raw.author.url }
      : undefined,
    attachments: thumbnail
      ? [{ type: 'video', url: raw.url, title: raw.title, media: { image: { src: thumbnail } } }]
      : [],
  };
};

type RawFacebookPostDetail = {
  post_id?: string;
  url?: string;
  description?: string;
  creation_time?: string | number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
  view_count?: number;
  image_url?: string;
  video?: { thumbnail?: string; sd_url?: string; hd_url?: string };
  author?: { id?: string; name?: string; url?: string };
};

const normalizeFacebookPostDetail = (raw: RawFacebookPostDetail): FacebookPost => {
  const thumbnail = raw.video?.thumbnail ?? raw.image_url ?? undefined;
  const attachmentType = raw.video ? 'video' : raw.image_url ? 'photo' : undefined;
  return {
    id: String(raw.post_id ?? ''),
    url: raw.url ?? '',
    text: raw.description ?? '',
    created_time: toIsoDate(raw.creation_time),
    reactions_count: raw.like_count,
    comments_count: raw.comment_count,
    shares_count: raw.share_count,
    video_views: raw.view_count,
    author: raw.author,
    attachments:
      attachmentType && thumbnail
        ? [
            {
              type: attachmentType,
              url: raw.video?.hd_url ?? raw.video?.sd_url ?? raw.image_url,
              media: { image: { src: thumbnail } },
            },
          ]
        : [],
  };
};

type RawYouTubeChannel = {
  id?: string;
  title?: string;
  handle?: string;
  url?: string;
  thumbnail?: string;
};

type RawYouTubeVideo = {
  id?: string;
  url?: string;
  title?: string;
  description?: string;
  thumbnail?: string | { url?: string };
  channel?: RawYouTubeChannel;
  viewCountInt?: number;
  view_count?: number;
  likeCountInt?: number;
  like_count?: number;
  commentCountInt?: number;
  comment_count?: number;
  publishedTime?: string;
  published_at?: string;
  publishDate?: string;
};

const youtubeChannelUrl = (channel: RawYouTubeChannel): string | undefined => {
  if (channel.url) return channel.url;
  if (channel.handle) {
    return channel.handle.startsWith('channel/')
      ? `https://www.youtube.com/${channel.handle}`
      : `https://www.youtube.com/${channel.handle.startsWith('@') ? channel.handle : `@${channel.handle}`}`;
  }
  return channel.id ? `https://www.youtube.com/channel/${channel.id}` : undefined;
};

const youtubeThumbnailUrl = (thumbnail: RawYouTubeVideo['thumbnail']): string | undefined => {
  if (typeof thumbnail === 'string') return thumbnail;
  return thumbnail?.url;
};

const youtubeThumbnails = (
  url: string | undefined,
): YouTubeVideo['thumbnails'] | undefined =>
  url ? { default: { url }, medium: { url }, high: { url }, maxres: { url } } : undefined;

const normalizeYouTubeVideo = (raw: RawYouTubeVideo): YouTubeVideo => {
  const id = String(raw.id ?? '');
  return {
    id,
    url: raw.url ?? (id ? `https://www.youtube.com/watch?v=${id}` : ''),
    title: raw.title,
    description: raw.description,
    published_at: raw.publishedTime ?? raw.published_at ?? raw.publishDate,
    view_count: raw.viewCountInt ?? raw.view_count,
    like_count: raw.likeCountInt ?? raw.like_count,
    comment_count: raw.commentCountInt ?? raw.comment_count,
    channel: raw.channel
      ? { id: raw.channel.id, title: raw.channel.title, url: youtubeChannelUrl(raw.channel) }
      : undefined,
    thumbnails: youtubeThumbnails(youtubeThumbnailUrl(raw.thumbnail)),
  };
};

type RawRedditPost = {
  id?: string;
  name?: string;
  url?: string;
  title?: string;
  selftext?: string;
  subreddit?: string;
  author?: string;
  created_utc?: number;
  score?: number;
  num_comments?: number;
};

const normalizeRedditPost = (raw: RawRedditPost): RedditPost => ({
  id: raw.id ?? raw.name ?? '',
  url: raw.url ?? '',
  title: raw.title,
  selftext: raw.selftext,
  subreddit: raw.subreddit,
  author: raw.author,
  created_utc: raw.created_utc,
  score: raw.score,
  num_comments: raw.num_comments,
});

// ============ Instagram ============

export async function scInstagramReelsSearch(
  query: string,
  options: { limit?: number; includeTranscript?: boolean } = {}
): Promise<ScrapeCreatorsResponse<InstagramSearchResult>> {
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 25);
  const response = await scFetch<{ reels?: RawInstagramReel[] }>(
    '/v2/instagram/reels/search',
    { query },
  );
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<InstagramSearchResult>;
  }
  const items = (response.data?.reels ?? []).slice(0, limit).map(normalizeInstagramReel);
  return { ...response, data: { items } };
}

export async function scInstagramPostInfo(
  url: string,
  options: { includeTranscript?: boolean } = {}
): Promise<ScrapeCreatorsResponse<InstagramReel>> {
  const response = await scFetch<{ xdt_shortcode_media?: RawInstagramReel } & RawInstagramReel>(
    '/v1/instagram/post',
    { url },
  );
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<InstagramReel>;
  }
  const raw = response.data?.xdt_shortcode_media ?? response.data;
  return { ...response, data: raw ? normalizeInstagramReel(raw) : undefined };
}

export async function scInstagramTranscript(
  url: string
): Promise<ScrapeCreatorsResponse<{ transcript: string }>> {
  return scFetch<{ transcript: string }>('/v2/instagram/media/transcript', { url });
}

// ============ Facebook ============

export async function scFacebookProfileOrPosts(
  query: string,
  options: { limit?: number; includeTranscript?: boolean } = {}
): Promise<ScrapeCreatorsResponse<{ posts: FacebookPost[] }>> {
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 25);
  const response = await scFetch<{ videos?: RawFacebookVideo[] }>(
    '/v1/facebook/search/videos',
    { query },
  );
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<{ posts: FacebookPost[] }>;
  }
  const posts = (response.data?.videos ?? []).slice(0, limit).map(normalizeFacebookVideo);
  return { ...response, data: { posts } };
}

export async function scFacebookPostInfo(
  url: string,
  options: { includeTranscript?: boolean } = {}
): Promise<ScrapeCreatorsResponse<FacebookPost>> {
  const response = await scFetch<RawFacebookPostDetail>('/v1/facebook/post', {
    url,
    ...(options.includeTranscript ? { get_transcript: true } : {}),
  });
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<FacebookPost>;
  }
  return {
    ...response,
    data: response.data ? normalizeFacebookPostDetail(response.data) : undefined,
  };
}

export async function scFacebookTranscript(
  url: string
): Promise<ScrapeCreatorsResponse<{ transcript: string }>> {
  return scFetch<{ transcript: string }>('/v1/facebook/post/transcript', { url });
}

// ============ YouTube ============

export async function scYouTubeSearch(
  query: string,
  options: { limit?: number; includeTranscript?: boolean } = {}
): Promise<ScrapeCreatorsResponse<{ videos: YouTubeVideo[] }>> {
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 25);
  const response = await scFetch<{ videos?: RawYouTubeVideo[] }>('/v1/youtube/search', {
    query,
  });
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<{ videos: YouTubeVideo[] }>;
  }
  const videos = (response.data?.videos ?? []).slice(0, limit).map(normalizeYouTubeVideo);
  return { ...response, data: { videos } };
}

export async function scYouTubeVideoInfo(
  url: string,
  options: { includeTranscript?: boolean } = {}
): Promise<ScrapeCreatorsResponse<YouTubeVideo>> {
  const response = await scFetch<RawYouTubeVideo>('/v1/youtube/video', {
    url,
    ...(options.includeTranscript ? { get_transcript: true } : {}),
  });
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<YouTubeVideo>;
  }
  return {
    ...response,
    data: response.data ? normalizeYouTubeVideo(response.data) : undefined,
  };
}

export async function scYouTubeTranscript(
  url: string
): Promise<ScrapeCreatorsResponse<{ transcript: string }>> {
  return scFetch<{ transcript: string }>('/v1/youtube/video/transcript', { url });
}

// ============ Reddit ============

export async function scRedditSearch(
  query: string,
  options: { limit?: number; includeComments?: boolean } = {}
): Promise<ScrapeCreatorsResponse<{ posts: RedditPost[] }>> {
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 25);
  const response = await scFetch<{ posts?: RawRedditPost[] }>('/v1/reddit/search', {
    query,
    ...(options.includeComments ? { include_comments: true } : {}),
  });
  if (!response.ok) {
    return response as unknown as ScrapeCreatorsResponse<{ posts: RedditPost[] }>;
  }
  const posts = (response.data?.posts ?? []).slice(0, limit).map(normalizeRedditPost);
  return { ...response, data: { posts } };
}

export async function scRedditComments(
  url: string,
  options: { limit?: number } = {}
): Promise<ScrapeCreatorsResponse<{ comments: RedditComment[] }>> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  return scFetch<{ comments: RedditComment[] }>('/v1/reddit/comments', {
    url,
    limit,
  });
}

// ============ Budget / Health ============

/**
 * Checks remaining budget for the current run (useful for cron / public endpoints).
 * Returns max calls allowed per run from env.
 */
export const getScrapeCreatorsBudget = (): number => env.SCRAPECREATORS_MAX_CALLS_PER_RUN ?? 15;