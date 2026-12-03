import { env } from '@/lib/env';
import { firecrawlScrape, firecrawlSearch } from './firecrawl';

export interface InstagramSignalItem {
  id: string;
  shortcode: string;
  url: string;
  title: string;
  caption: string;
  hashtags: string[];
  mentionedLocations: string[];
  thumbnailUrl?: string;
  source: 'graph_api' | 'firecrawl' | 'url_analysis';
  publishedAt?: string;
}

export interface MetaOAuthConfig {
  clientId: string;
  configId: string;
  redirectUri: string;
  hasAppSecret: boolean;
  hasInstagramToken: boolean;
  hasBusinessAccountId: boolean;
}

export interface MetaOAuthPage {
  id: string;
  name?: string;
  accessToken?: string;
  instagramBusinessAccountId?: string | null;
  instagramUsername?: string | null;
}

const REGION_PLACE_HINTS = [
  'Coimbatore',
  'Valparai',
  'Siruvani',
  'Kovai Kutralam',
  'Monkey Falls',
  'Thirumoorthy',
  'Aliyar',
  'Topslip',
  'Anamalai',
  'Anaimalai',
  'Pollachi',
  'Marudhamalai',
  'Isha',
  'Velliangiri',
  'Chinnakallar',
  'Sholayar',
  'Athirappilly',
  'Mettupalayam',
  'Kallar',
  'Kodiveri',
  'Bhavani Sagar',
  'Parambikulam',
  'Nallamudi',
  'Balaji Temple',
  'Gedee Car Museum',
  'Gass Forest Museum',
  'Black Thunder',
];

export const getMetaOAuthConfig = (): MetaOAuthConfig => ({
  clientId: env.META_APP_ID || '2133308093945557',
  configId: env.META_CONFIG_ID || '2229863315080135',
  redirectUri:
    env.META_REDIRECT_URI ||
    'https://urimaiguide-ten.vercel.app/api/integrations/instagram/callback',
  hasAppSecret: Boolean(env.META_APP_SECRET),
  hasInstagramToken: Boolean(env.INSTAGRAM_ACCESS_TOKEN),
  hasBusinessAccountId: Boolean(env.INSTAGRAM_BUSINESS_ACCOUNT_ID),
});

/**
 * Builds the exact Meta Business Login OAuth dialog URL configured for Instagram integration.
 * Pass `redirectUri` when the callback route must use the current HTTPS origin.
 */
export const buildMetaInstagramOAuthUrl = (state: string, redirectUri?: string): string => {
  const cfg = getMetaOAuthConfig();
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    config_id: cfg.configId,
    display: 'popup',
    override_default_response_type: 'true',
    redirect_uri: redirectUri || cfg.redirectUri,
    response_type: 'code',
    state,
    prompt: 'login',
  });
  return `https://www.facebook.com/dialog/oauth?${params.toString()}`;
};

export type MetaTokenExchangeResult =
  | {
      ok: true;
      accessToken: string;
      expiresInSeconds: number | null;
      instagramBusinessAccountId: string | null;
      instagramUsername: string | null;
      pagesCount: number;
      pages: MetaOAuthPage[];
    }
  | {
      ok: false;
      reason: 'MISSING_SECRET' | 'OAUTH_ERROR';
      message: string;
    };

/**
 * Exchanges an authorization code from Meta Business Login redirect (`redirect_uri`)
 * for an access token and resolves linked Instagram Business Account when deployed with META_APP_SECRET.
 */
export const exchangeMetaOAuthCode = async (
  code: string,
  redirectUriOverride?: string,
): Promise<MetaTokenExchangeResult> => {
  const cfg = getMetaOAuthConfig();
  if (!env.META_APP_SECRET) {
    return {
      ok: false,
      reason: 'MISSING_SECRET',
      message:
        'Add META_APP_SECRET in the deployment environment to exchange Meta OAuth codes. The redirect URI itself can be configured now.',
    };
  }

  try {
    const redirectUri = redirectUriOverride || cfg.redirectUri;
    const tokenParams = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      client_secret: env.META_APP_SECRET,
      code,
    });
    const tokenRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`,
      { cache: 'no-store' },
    );
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: { message?: string };
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return {
        ok: false,
        reason: 'OAUTH_ERROR',
        message: tokenJson.error?.message ?? 'Failed to exchange Meta OAuth code.',
      };
    }

    const pagesRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(tokenJson.access_token)}`,
      { cache: 'no-store' },
    );
    const pagesJson = (await pagesRes.json()) as {
      data?: Array<{
        id: string;
        name?: string;
        access_token?: string;
        instagram_business_account?: { id: string; username?: string };
      }>;
      error?: { message?: string };
    };

    const pages: MetaOAuthPage[] = (pagesJson.data ?? []).map((page) => ({
      id: page.id,
      name: page.name,
      accessToken: page.access_token,
      instagramBusinessAccountId: page.instagram_business_account?.id ?? null,
      instagramUsername: page.instagram_business_account?.username ?? null,
    }));
    const igPage = pages.find((page) => page.instagramBusinessAccountId);

    return {
      ok: true,
      accessToken: tokenJson.access_token,
      expiresInSeconds: tokenJson.expires_in ?? null,
      instagramBusinessAccountId: igPage?.instagramBusinessAccountId ?? null,
      instagramUsername: igPage?.instagramUsername ?? null,
      pagesCount: pages.length,
      pages,
    };
  } catch (error) {
    return {
      ok: false,
      reason: 'OAUTH_ERROR',
      message: error instanceof Error ? error.message : 'Meta OAuth exchange failed.',
    };
  }
};

export const extractHashtags = (text: string): string[] => {
  const matches = text.match(/#[a-zA-Z0-9_]+/g) ?? [];
  return Array.from(new Set(matches.slice(0, 12)));
};

export const extractMentionedLocations = (text: string): string[] => {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const hint of REGION_PLACE_HINTS) {
    if (lower.includes(hint.toLowerCase())) {
      found.push(hint);
    }
  }
  const capitalizedMatches =
    text.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\s+(?:Falls|Waterfalls|Dam|Hills|Temple|Peak|Forest|Museum|Viewpoint)\b/g) ??
    [];
  for (const m of capitalizedMatches) {
    if (!found.some((f) => f.toLowerCase() === m.toLowerCase())) {
      found.push(m);
    }
  }
  return found.slice(0, 8);
};

const extractShortcode = (url: string): string => {
  const match = url.match(/instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/i);
  if (match?.[1]) return match[1];
  return Buffer.from(url).toString('base64url').slice(0, 24);
};

async function searchInstagramViaGraphApi(
  hashtag: string,
  limit: number,
): Promise<InstagramSignalItem[]> {
  const token = env.INSTAGRAM_ACCESS_TOKEN;
  const igUserId = env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
  if (!token || !igUserId) return [];

  const cleanTag = hashtag.replace(/^#/, '').replace(/\s+/g, '').toLowerCase() || 'coimbatore';
  try {
    const searchUrl = `https://graph.facebook.com/v21.0/ig_hashtag_search?user_id=${encodeURIComponent(igUserId)}&q=${encodeURIComponent(cleanTag)}&access_token=${encodeURIComponent(token)}`;
    const searchRes = await fetch(searchUrl, { cache: 'no-store' });
    const searchJson = (await searchRes.json()) as { data?: Array<{ id: string }> };
    const hashtagId = searchJson.data?.[0]?.id;
    if (!hashtagId) return [];

    const mediaUrl = `https://graph.facebook.com/v21.0/${hashtagId}/top_media?user_id=${encodeURIComponent(igUserId)}&fields=id,caption,permalink,media_url,timestamp&access_token=${encodeURIComponent(token)}`;
    const mediaRes = await fetch(mediaUrl, { cache: 'no-store' });
    const mediaJson = (await mediaRes.json()) as {
      data?: Array<{
        id: string;
        caption?: string;
        permalink?: string;
        media_url?: string;
        timestamp?: string;
      }>;
    };

    return (mediaJson.data ?? []).slice(0, limit).map((item) => {
      const caption = item.caption ?? '';
      const permalink = item.permalink ?? 'https://www.instagram.com/';
      return {
        id: item.id,
        shortcode: extractShortcode(permalink),
        url: permalink,
        title: caption.split('\n')[0]?.slice(0, 120) || `Instagram #${cleanTag}`,
        caption,
        hashtags: extractHashtags(caption),
        mentionedLocations: extractMentionedLocations(caption),
        thumbnailUrl: item.media_url,
        source: 'graph_api' as const,
        publishedAt: item.timestamp,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Discovers public Instagram reels/posts mentioning Coimbatore & Western Ghats places
 * via Graph API (post-deploy OAuth) or Firecrawl search (active immediately pre-deploy).
 */
export async function discoverInstagramMedia(options: {
  query?: string;
  limit?: number;
} = {}): Promise<{ items: InstagramSignalItem[]; mode: 'graph_api' | 'firecrawl' | 'none' }> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 15);
  const queryText = options.query?.trim() || 'Coimbatore waterfalls OR Valparai OR Siruvani';

  if (env.INSTAGRAM_ACCESS_TOKEN && env.INSTAGRAM_BUSINESS_ACCOUNT_ID) {
    const graphItems = await searchInstagramViaGraphApi(queryText.split(/\s+/)[0], limit);
    if (graphItems.length > 0) {
      return { items: graphItems, mode: 'graph_api' };
    }
  }

  const fcKey = env.FIRECRAWL_API_KEY;
  if (!fcKey) {
    return { items: [], mode: 'none' };
  }

  const search = await firecrawlSearch({
    query: `site:instagram.com (${queryText}) Coimbatore`,
    limit,
    sources: ['web'],
  });
  if (!search.ok) {
    return { items: [], mode: 'firecrawl' };
  }

  const items: InstagramSignalItem[] = search.web
    .filter((entry) => /instagram\.com/i.test(entry.url))
    .slice(0, limit)
    .map((entry) => {
      const url = entry.url;
      const title = entry.title ?? 'Instagram travel highlight';
      const caption = entry.description ?? title;
      const combined = `${title} ${caption}`;
      const shortcode = extractShortcode(url);
      const isPostUrl = /instagram\.com\/(?:p|reel|tv)\//i.test(url);
      return {
        id: shortcode,
        shortcode,
        url,
        title,
        caption,
        hashtags: extractHashtags(combined),
        mentionedLocations: extractMentionedLocations(combined),
        // Instagram serves the public cover without a token for post/reel URLs.
        thumbnailUrl: isPostUrl
          ? `https://www.instagram.com/p/${shortcode}/media/?size=l`
          : undefined,
        source: 'firecrawl' as const,
      };
    });

  return { items, mode: 'firecrawl' };
}

/**
 * Analyzes a pasted Instagram post/reel URL to extract caption hints & mentioned Coimbatore locations.
 */
export async function analyzeInstagramUrl(postUrl: string): Promise<InstagramSignalItem | null> {
  if (!/instagram\.com/i.test(postUrl)) return null;
  const cleanUrl = postUrl.trim().split('?')[0];
  const shortcode = extractShortcode(cleanUrl);
  let title = `Instagram post ${shortcode}`;
  let caption = '';

  if (env.FIRECRAWL_API_KEY) {
    const scraped = await firecrawlScrape({ url: cleanUrl, timeoutMs: 20_000 });
    if (scraped.ok) {
      const metadata = scraped.metadata ?? {};
      const metaTitle = typeof metadata.title === 'string' ? metadata.title : '';
      const metaDescription =
        typeof metadata.ogDescription === 'string'
          ? metadata.ogDescription
          : typeof metadata.description === 'string'
            ? metadata.description
            : '';
      title = metaTitle || title;
      caption = metaDescription || scraped.markdown?.slice(0, 900) || '';
    }
  }

  if (!caption && env.FIRECRAWL_API_KEY) {
    const search = await firecrawlSearch({
      query: `site:instagram.com "${shortcode}"`,
      limit: 3,
      sources: ['web'],
    });
    const first = search.web[0];
    if (first) {
      title = first.title || title;
      caption = first.description || '';
    }
  }

  const combined = `${title} ${caption} ${cleanUrl}`;
  const mentioned = extractMentionedLocations(combined);

  return {
    id: shortcode,
    shortcode,
    url: cleanUrl,
    title,
    caption: caption || 'Instagram URL queued for place matching.',
    hashtags: extractHashtags(combined),
    mentionedLocations: mentioned.length > 0 ? mentioned : ['Coimbatore'],
    source: 'url_analysis',
  };
}
