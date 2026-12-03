import { firecrawlSearch, hasFirecrawl } from './firecrawl';
import { extractHashtags, extractMentionedLocations } from './instagram';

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
  options: { query?: string; limit?: number } = {},
): Promise<{ items: FacebookRecommendationItem[]; mode: 'firecrawl' | 'none' }> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 15);
  const queryText = options.query?.trim() || 'Coimbatore waterfalls hidden places';

  if (!hasFirecrawl()) {
    return { items: [], mode: 'none' };
  }

  const search = await firecrawlSearch({
    query: `site:facebook.com (${queryText}) Coimbatore`,
    limit: limit + 4,
    sources: ['web'],
    location: 'India',
  });
  if (!search.ok) {
    return { items: [], mode: 'firecrawl' };
  }

  const seen = new Set<string>();
  const items: FacebookRecommendationItem[] = [];

  for (const result of search.web) {
    if (!/facebook\.com/i.test(result.url)) continue;
    if (NON_CONTENT_PATHS.test(result.url)) continue;
    if (seen.has(result.url)) continue;
    seen.add(result.url);

    const title =
      result.title?.replace(/\s*\|\s*Facebook\s*$/i, '').trim() || 'Facebook travel post';
    const caption = result.description?.trim() || title;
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
      mentionedLocations: extractMentionedLocations(combined),
      hashtags: extractHashtags(combined),
      source: 'firecrawl',
    });

    if (items.length >= limit) break;
  }

  return { items, mode: 'firecrawl' };
}
