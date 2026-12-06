import { env } from '@/lib/env';
import { firecrawlSearch, hasFirecrawl } from '@/lib/social/firecrawl';
import { getFacebookAuth } from '@/lib/social/credentials';
import {
  scFacebookProfileOrPosts,
  scFacebookPostInfo,
  hasScrapeCreators,
} from '@/lib/social/scrapecreators';
import {
  chooseLocationLabel,
  extractAuthorHandle,
  inferAccessHint,
  inferOwnership,
  parseSocialStats,
} from '../normalize';
import type { AdapterContext, AdapterResult, DiscoveredMedia } from '../types';

const GRAPH = 'https://graph.facebook.com/v21.0';

type FacebookPlace = {
  id: string;
  name?: string;
  location?: { latitude?: number; longitude?: number; city?: string; country?: string };
  link?: string;
};

type FacebookPost = {
  id: string;
  message?: string;
  created_time?: string;
  permalink_url?: string;
  full_picture?: string;
  from?: { id?: string; name?: string };
  attachments?: {
    data?: Array<{
      type?: string;
      url?: string;
      title?: string;
      media?: { image?: { src?: string } };
    }>;
  };
  likes?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
  shares?: { count?: number };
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

async function graphGet<T>(
  path: string,
  params: Record<string, string>,
): Promise<{ data?: T; error?: { message?: string } }> {
  const url = new URL(`${GRAPH}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  return (await response.json()) as { data?: T; error?: { message?: string } };
}

const postToMedia = (
  post: FacebookPost,
  place: FacebookPlace,
  term: string,
): DiscoveredMedia | null => {
  const lat = asNumber(place.location?.latitude);
  const lon = asNumber(place.location?.longitude);
  const attachment = post.attachments?.data?.[0];
  const isVideo =
    attachment?.type === 'video' ||
    /\/videos?\//i.test(post.permalink_url ?? '') ||
    /\/reel\//i.test(post.permalink_url ?? '');
  const platformId = post.id;
  const url = post.permalink_url ?? `https://www.facebook.com/${platformId}`;
  const thumbnail =
    post.full_picture ??
    attachment?.media?.image?.src ??
    (attachment?.type === 'photo' ? attachment.url : null) ??
    null;

  return {
    platform: 'FACEBOOK',
    platformId,
    mediaType: isVideo ? 'VIDEO' : 'PHOTO',
    url,
    thumbnailUrl: thumbnail,
    caption: post.message ?? null,
    authorHandle: post.from?.name ?? place.name ?? null,
    authorUrl: post.from?.id ? `https://www.facebook.com/${post.from.id}` : place.link ?? null,
    locationLabel: place.name ?? term,
    locationPlatformId: place.id,
    locationSource: 'PLATFORM_TAG',
    lat,
    lon,
    geoPrecision: lat !== null && lon !== null ? 'EXACT' : 'APPROX',
    engagement: {
      likes: post.likes?.summary?.total_count ?? undefined,
      comments: post.comments?.summary?.total_count ?? undefined,
      shares: post.shares?.count ?? undefined,
    },
    postedAt: post.created_time ? new Date(post.created_time) : null,
    raw: {
      source: 'graph_api',
      placeName: place.name ?? null,
      placeLink: place.link ?? null,
      ...post,
    },
  };
};

async function discoverFacebookGraph(context: AdapterContext): Promise<AdapterResult> {
  const auth = await getFacebookAuth();
  if (!auth?.token) {
    return { items: [], mode: 'graph_api', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const items = new Map<string, DiscoveredMedia>();
  const locationTerms = (context.placeTerms.length > 0 ? context.placeTerms : context.terms).slice(0, 3);

  for (const term of locationTerms) {
    const search = await graphGet<FacebookPlace[]>('/search', {
      type: 'place',
      q: term,
      center: `${context.center.lat},${context.center.lon}`,
      distance: String(Math.round(context.radiusM)),
      fields: 'id,name,location,link',
      limit: '5',
      access_token: auth.token,
    });
    if (search.error) {
      errors.push(`Facebook place search "${term}": ${search.error.message ?? 'failed'}`);
      continue;
    }

    for (const place of search.data ?? []) {
      const fields =
        'id,message,created_time,permalink_url,full_picture,from{id,name},attachments{media,type,url,title},likes.summary(true),comments.summary(true),shares';
      const tagged = await graphGet<FacebookPost[]>(`/${place.id}/tagged`, {
        fields,
        limit: '8',
        access_token: auth.token,
      });

      let posts = tagged.data ?? [];
      if (tagged.error) {
        errors.push(`Facebook tagged media at "${place.name ?? place.id}": ${tagged.error.message ?? 'failed'}`);
      }
      if (posts.length === 0) {
        const feed = await graphGet<FacebookPost[]>(`/${place.id}/feed`, {
          fields,
          limit: '8',
          access_token: auth.token,
        });
        if (feed.error) {
          errors.push(`Facebook page feed at "${place.name ?? place.id}": ${feed.error.message ?? 'failed'}`);
        }
        posts = feed.data ?? [];
      }

      for (const post of posts) {
        const mapped = postToMedia(post, place, term);
        if (mapped) items.set(mapped.platformId, mapped);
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

async function discoverFacebookScrapeCreators(context: AdapterContext): Promise<AdapterResult> {
  if (!hasScrapeCreators()) {
    return { items: [], mode: 'scrapecreators', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const terms = context.terms.slice(0, 4);
  const queries = terms.map((term) => term.replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim());

  const byUrl = new Map<string, DiscoveredMedia>();

  for (const query of queries) {
    const search = await scFacebookProfileOrPosts(query, {
      limit: Math.min(12, context.limit),
      includeTranscript: false,
    });
    if (!search.ok) {
      errors.push(search.error ?? 'ScrapeCreators Facebook search failed.');
      continue;
    }

    for (const post of search.data?.posts ?? []) {
      if (!post.url || byUrl.has(post.url)) continue;
      if (/\/(login|help|policies|privacy|business|ads|watch)\b/i.test(post.url)) continue;
      if (
        !/\/(?:posts|videos?|reel|reels|photos?|permalink\.php|story\.php|share)\b|[?&](?:fbid|story_fbid)=/i.test(
          post.url,
        )
      ) {
        continue;
      }

      const text = post.text ?? '';
      const attachment = post.attachments?.[0];
      const isVideo =
        attachment?.type === 'video' ||
        /\/videos?\//i.test(post.url) ||
        /\/reel\//i.test(post.url);
      const platformId =
        post.id ??
        post.url.match(/\/(?:posts|videos|reel)\/([A-Za-z0-9._-]+)/)?.[1] ??
        post.url;

      const thumbnail =
        attachment?.media?.image?.src ??
        (attachment?.type === 'photo' ? attachment.url : null) ??
        null;

      byUrl.set(post.url, {
        platform: 'FACEBOOK',
        platformId,
        mediaType: isVideo ? 'VIDEO' : 'PHOTO',
        url: post.url,
        thumbnailUrl: thumbnail,
        caption: text ?? null,
        authorHandle: post.author?.name ?? null,
        authorUrl: post.author?.url ?? null,
        locationLabel: chooseLocationLabel(text, null, context.knownLabels),
        locationPlatformId: null,
        locationSource: 'CAPTION_MENTION',
        lat: null,
        lon: null,
        geoPrecision: 'UNKNOWN',
        engagement: {
          likes: post.reactions_count ?? 0,
          comments: post.comments_count ?? 0,
          shares: post.shares_count ?? 0,
          views: post.video_views ?? 0,
        },
        postedAt: post.created_time ? new Date(post.created_time) : null,
        raw: {
          source: 'scrapecreators_search',
          query,
          author: post.author ?? null,
          attachments: post.attachments ?? [],
          transcript: post.transcript ?? null,
        },
        discoveryQuery: query,
        discoveryRadiusM: context.radiusM,
      });
    }
  }

  // Enrich top results with full post info (better engagement, transcripts if enabled)
  const enrichTargets = [...byUrl.values()].slice(0, Math.max(0, context.maxScrapes));
  for (const item of enrichTargets) {
    const full = await scFacebookPostInfo(item.url, { includeTranscript: env.SCRAPECREATORS_TRANSCRIPTS_ENABLED });
    if (!full.ok) {
      errors.push(full.error ?? `ScrapeCreators post info failed for ${item.url}`);
      continue;
    }

    const post = full.data;
    if (!post) continue;

    item.caption = post.text ?? item.caption;
    item.thumbnailUrl =
      post.attachments?.[0]?.media?.image?.src ??
      (post.attachments?.[0]?.type === 'photo' ? post.attachments?.[0]?.url : null) ??
      item.thumbnailUrl;
    item.authorHandle = post.author?.name ?? item.authorHandle;
    item.authorUrl = post.author?.url ?? item.authorUrl;
    item.engagement = {
      likes: post.reactions_count ?? item.engagement.likes,
      comments: post.comments_count ?? item.engagement.comments,
      shares: post.shares_count ?? item.engagement.shares,
      views: post.video_views ?? item.engagement.views,
    };
    item.postedAt = post.created_time ? new Date(post.created_time) : item.postedAt;
    item.raw = {
      ...item.raw,
      source: 'scrapecreators_search+post',
      author: post.author ?? null,
      attachments: post.attachments ?? [],
      transcript: post.transcript ?? item.raw?.transcript ?? null,
    };
  }

  return {
    items: [...byUrl.values()].slice(0, context.limit),
    mode: 'scrapecreators',
    configured: true,
    errors,
  };
}

async function discoverFacebookFirecrawl(context: AdapterContext): Promise<AdapterResult> {
  if (!hasFirecrawl()) {
    return { items: [], mode: 'firecrawl', configured: false, errors: [] };
  }

  const errors: string[] = [];
  const terms = context.terms.slice(0, 4);
  const queries = [
    `site:facebook.com (${quotedTerms(terms)})`,
    `site:facebook.com/groups (${quotedTerms(terms)})`,
  ];
  const byUrl = new Map<string, DiscoveredMedia>();

  for (const query of queries) {
    const search = await firecrawlSearch({
      query,
      limit: Math.min(12, context.limit),
      sources: ['web'],
      location: 'India',
    });
    if (!search.ok) {
      errors.push(search.error ?? 'Firecrawl Facebook search failed.');
      continue;
    }

    for (const result of search.web) {
      if (!/facebook\.com/i.test(result.url)) continue;
      if (/\/(login|help|policies|privacy|business|ads|watch)\b/i.test(result.url)) continue;
      // Profiles and hashtag pages are not posts; require an openable post URL.
      if (
        !/\/(?:posts|videos?|reel|reels|photos?|permalink\.php|story\.php|share)\b|[?&](?:fbid|story_fbid)=/i.test(
          result.url,
        )
      ) {
        continue;
      }
      if (byUrl.has(result.url)) continue;

      const text = `${result.title ?? ''}\n${result.description ?? ''}`.trim();
      const stats = parseSocialStats(text);
      const isVideo = /\/videos?\//i.test(result.url) || /\/reel\//i.test(result.url) || /\/watch\//i.test(result.url);
      const label = chooseLocationLabel(text, null, context.knownLabels);
      const platformId =
        result.url.match(/\/(?:posts|videos|reel)\/([A-Za-z0-9._-]+)/)?.[1] ??
        result.url.match(/[?&]story_fbid=([A-Za-z0-9._-]+)/)?.[1] ??
        result.url;

      byUrl.set(result.url, {
        platform: 'FACEBOOK',
        platformId,
        mediaType: isVideo ? 'VIDEO' : 'PHOTO',
        url: result.url,
        thumbnailUrl: null,
        caption: result.description ?? result.title ?? null,
        authorHandle: extractAuthorHandle(text) ?? null,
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
          shares: stats.shares,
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

  // Facebook post pages are not scrapeable through the hosted Firecrawl API
  // (enterprise-only). Keep the richer captions/thumbnails for the official
  // Graph API path; Firecrawl search metadata is still enough to create tags.
  return {
    items: [...byUrl.values()].slice(0, context.limit),
    mode: 'firecrawl',
    configured: true,
    errors,
  };
}

/**
 * Facebook's official Place Search can find public Pages and their posts when a
 * user token is connected. ScrapeCreators is the public fallback; Firecrawl is last.
 */
export async function discoverFacebook(context: AdapterContext): Promise<AdapterResult> {
  const graph = await discoverFacebookGraph(context);
  if (graph.items.length > 0) return graph;

  const scrapeCreators = await discoverFacebookScrapeCreators(context);
  if (scrapeCreators.items.length > 0 || scrapeCreators.configured) {
    return {
      ...scrapeCreators,
      errors: [...graph.errors, ...scrapeCreators.errors],
    };
  }

  const firecrawl = await discoverFacebookFirecrawl(context);
  return {
    ...firecrawl,
    errors: [...graph.errors, ...scrapeCreators.errors, ...firecrawl.errors],
  };
}
