import { firecrawlSearch, hasFirecrawl } from './firecrawl';
import { extractHashtags, extractMentionedLocations } from './instagram';
import { isTourismSocialContent } from './tourism';

export interface FacebookRecommendationItem {
  id: string;
  url: string;
  title: string;
  caption: string;
  authorHandle: string | null;
  thumbnailUrl?: string;
  mentionedLocations: string[];
  hashtags: string[];
  source: 'firecrawl';
  publishedAt?: string;
}

const NON_CONTENT_PATHS =
  /\/(login|help|policies|privacy|business|ads|watch|events|marketplace|gaming|settings|fb-answers)\b/i;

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

/**
 * Public Facebook discovery for the search surface.
 *
 * Hosted Firecrawl cannot scrape Facebook post pages, so this uses its web
 * index only. The media discovery adapter still prefers the official Graph API
 * whenever a Page token is connected.
 */
export async function discoverFacebookPosts(
  options: { query?: string; queries?: string[]; knownLabels?: string[]; limit?: number } = {},
): Promise<{ items: FacebookRecommendationItem[]; mode: 'firecrawl' | 'none' }> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 15);
  const supplied = (options.queries?.length ? options.queries : [options.query])
    .map((query) => query?.trim())
    .filter((query): query is string => Boolean(query));
  const searchQueries = (
    supplied.length > 0 ? supplied : ['Coimbatore waterfalls hidden places']
  ).slice(0, 3);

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

  for (const queryText of searchQueries.slice(0, 3)) {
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
