import { firecrawlSearch, hasFirecrawl } from './firecrawl';
import { extractHashtags, extractMentionedLocations } from './instagram';
import { isTourismSocialContent } from './tourism';
import { scFacebookProfileOrPosts, hasScrapeCreators } from './scrapecreators';
import { env } from '@/lib/env';

export interface FacebookRecommendationItem {
  id: string;
  url: string;
  title: string;
  caption: string;
  authorHandle: string | null;
  thumbnailUrl?: string;
  mentionedLocations: string[];
  hashtags: string[];
  source: 'firecrawl' | 'graph_api' | 'scrapecreators';
  publishedAt?: string;
}

export interface FacebookPageSearchResult {
  id: string;
  name: string;
  location?: {
    city: string;
    country: string;
    latitude: number;
    longitude: number;
    state: string;
    street: string;
    zip: number;
  };
  link: string;
  is_eligible_for_branded_content?: boolean;
  is_unclaimed?: boolean;
  verification_status?: string;
}

const NON_CONTENT_PATHS =
  /\/(login|help|policies|privacy|business|ads|watch|events|marketplace|gaming|settings|fb-answers)\b/i;

/** Pages/landing pages are not posts; require an openable post/video/photo path. */
const POST_URL_PATTERN =
  /\/(?:posts|videos|reel|reels|photos|photo|permalink\.php|story\.php|share)\b|[?&](?:fbid|story_fbid)=/i;

const RESERVED_HANDLES = new Set([
  'posts',
  'videos',
  'video',
  'reel',
  'reels',
  'groups',
  'group',
  'photo',
  'photos',
  'story.php',
  'permalink.php',
  'watch',
  'share',
]);

async function searchFacebookViaScrapeCreators(
  query: string,
  limit: number,
  knownLabels: string[] = [],
): Promise<FacebookRecommendationItem[]> {
  const search = await scFacebookProfileOrPosts(query, { limit });
  if (!search.ok) return [];

  return (search.data?.posts ?? []).slice(0, limit).map((post) => {
    const caption = post.text ?? post.attachments?.[0]?.title ?? '';
    const title = caption.split('\n')[0]?.slice(0, 120) || 'Facebook travel post';
    const platformId = post.id || Buffer.from(post.url).toString('base64url').slice(0, 40);
    return {
      id: platformId,
      url: post.url,
      title,
      caption,
      authorHandle: post.author?.name ?? null,
      thumbnailUrl: post.attachments?.[0]?.media?.image?.src,
      mentionedLocations: extractMentionedLocations(`${title} ${caption}`, knownLabels),
      hashtags: extractHashtags(`${title} ${caption}`),
      source: 'scrapecreators' as const,
      publishedAt: post.created_time,
    };
  });
}

/**
 * Public Facebook discovery for the search surface.
 *
 * Prefers ScrapeCreators' public video/reel search, then the official Graph API
 * (when a Page token is connected), then the Firecrawl web index. Hosted
 * Firecrawl cannot scrape Facebook post pages, so it is only a last resort.
 */
export async function discoverFacebookPosts(
  options: { query?: string; queries?: string[]; knownLabels?: string[]; limit?: number } = {},
): Promise<{ items: FacebookRecommendationItem[]; mode: 'scrapecreators' | 'firecrawl' | 'none' }> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 15);
  const supplied = (options.queries?.length ? options.queries : [options.query])
    .map((query) => query?.trim())
    .filter((query): query is string => Boolean(query));
  const searchQueries = (
    supplied.length > 0 ? supplied : ['Coimbatore waterfalls hidden places']
  ).slice(0, 2);

  // Prefer ScrapeCreators public search: it returns real Facebook videos and
  // reels with captions and thumbnails, without needing a Page token.
  if (hasScrapeCreators()) {
    const byUrl = new Map<string, FacebookRecommendationItem>();
    for (const query of searchQueries) {
      const items = await searchFacebookViaScrapeCreators(query, limit, options.knownLabels);
      for (const item of items) {
        if (!item.url || byUrl.has(item.url)) continue;
        if (NON_CONTENT_PATHS.test(item.url)) continue;
        if (!POST_URL_PATTERN.test(item.url)) continue;
        if (!isTourismSocialContent(`${item.title} ${item.caption}`)) continue;
        byUrl.set(item.url, item);
      }
      if (byUrl.size >= limit) break;
    }
    if (byUrl.size > 0) {
      return { items: [...byUrl.values()].slice(0, limit), mode: 'scrapecreators' };
    }
  }

  // Keyless fallback: search for Facebook posts mentioning tourism spots
  // via web search when Firecrawl is not configured.
  if (!hasFirecrawl()) {
    const seen = new Set<string>();
    const byShortcode = new Map<string, FacebookRecommendationItem>();
    const searchQueriesFallback = [
      'Coimbatore waterfalls hidden gems',
      'Valparai temple viewpoint',
      'Western Ghats monsoon',
    ];
    for (const queryText of searchQueriesFallback.slice(0, 3)) {
      const search = await firecrawlSearch({
        query: `site:facebook.com ${queryText}`,
        limit: limit + 4,
        sources: ['web'],
        location: 'India',
      });
      if (!search.ok) continue;

      for (const result of search.web) {
        if (!/facebook\.com/i.test(result.url)) continue;
        if (NON_CONTENT_PATHS.test(result.url)) continue;
        if (!POST_URL_PATTERN.test(result.url)) continue;
        if (seen.has(result.url)) continue;
        seen.add(result.url);

        const title =
          result.title?.replace(/\s*\|\s*Facebook\s*$/i, '').trim() || 'Facebook travel post';
        const caption = result.description?.trim() || title;
        if (!isTourismSocialContent(`${title} ${caption}`)) continue;

        const combined = `${title} ${caption}`;
        const handle = result.url.match(/facebook\.com\/([^/?#]+)/i)?.[1]?.toLowerCase() ?? null;
        const authorHandle = handle && !RESERVED_HANDLES.has(handle) ? handle : null;
        const platformId =
          result.url.match(/\/(?:posts|videos|reel|reels|photos)\/([A-Za-z0-9._-]+)/)?.[1] ??
          Buffer.from(result.url).toString('base64url').slice(0, 40);

        byShortcode.set(result.url, {
          id: platformId,
          url: result.url,
          title,
          caption,
          authorHandle,
          mentionedLocations: extractMentionedLocations(combined, options.knownLabels),
          hashtags: extractHashtags(combined),
          source: 'firecrawl',
        });

        if (byShortcode.size >= limit) break;
      }
      if (byShortcode.size >= limit) break;
    }
    return { items: [...byShortcode.values()].slice(0, limit), mode: 'firecrawl' };
  }

  const seen = new Set<string>();
  const items: FacebookRecommendationItem[] = [];

  for (const queryText of searchQueries.slice(0, 2)) {
    const search = await firecrawlSearch({
      query: `site:facebook.com (${queryText})`,
      limit: limit + 4,
      sources: ['web'],
      location: 'India',
    });
    if (!search.ok) continue;

    for (const result of search.web) {
      if (!/facebook\.com/i.test(result.url)) continue;
      if (NON_CONTENT_PATHS.test(result.url)) continue;
      if (!POST_URL_PATTERN.test(result.url)) continue;
      if (seen.has(result.url)) continue;

      const title =
        result.title?.replace(/\s*\|\s*Facebook\s*$/i, '').trim() || 'Facebook travel post';
      const caption = result.description?.trim() || title;
      if (!isTourismSocialContent(`${title} ${caption}`)) continue;

      seen.add(result.url);
      const combined = `${title} ${caption}`;
      const handle = result.url.match(/facebook\.com\/([^/?#]+)/i)?.[1]?.toLowerCase() ?? null;
      const authorHandle = handle && !RESERVED_HANDLES.has(handle) ? handle : null;
      const platformId =
        result.url.match(/\/(?:posts|videos|reel|reels|photos)\/([A-Za-z0-9._-]+)/)?.[1] ??
        Buffer.from(result.url).toString('base64url').slice(0, 40);

      items.push({
        id: platformId,
        url: result.url,
        title,
        caption,
        authorHandle,
        mentionedLocations: extractMentionedLocations(combined, options.knownLabels),
        hashtags: extractHashtags(combined),
        source: 'firecrawl',
      });

      if (items.length >= limit) break;
    }
    if (items.length >= limit) break;
  }

  return { items, mode: 'firecrawl' };
}

/**
 * Search for Facebook Pages using the Graph API.
 *
 * @param q - Search query string
 * @param fields - Comma-separated list of fields to return
 * @param limit - Maximum number of results to return
 * @returns Promise with array of Facebook Page search results
 */
export async function searchFacebookPages(
  q: string,
  fields: string = 'id,name,location,link',
  limit: number = 10,
): Promise<FacebookPageSearchResult[]> {
  const accessToken = env.FACEBOOK_ACCESS_TOKEN;
  if (!accessToken) {
    console.warn('FACEBOOK_ACCESS_TOKEN not configured, falling back to Firecrawl web search');
    return [];
  }

  try {
    const url = new URL('https://graph.facebook.com/v21.0/pages/search');
    url.searchParams.set('q', q);
    url.searchParams.set('fields', fields);
    url.searchParams.set('access_token', accessToken);

    const res = await fetch(url.toString(), {
      cache: 'no-store',
      headers: {
        'User-Agent': 'WildAtlas/1.0 (+https://travelseek.pages.dev)',
      },
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      console.error('Facebook Pages search error:', errData);
      return [];
    }

    const data = (await res.json()) as {
      data: FacebookPageSearchResult[];
      paging?: { cursors?: { before?: string; after?: string }; next?: string };
    };

    return (data.data ?? []).slice(0, limit);
  } catch (error) {
    console.error('Facebook Pages search exception:', error);
    return [];
  }
}
