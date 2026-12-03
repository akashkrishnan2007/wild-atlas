import { NextRequest } from 'next/server';

export const runtime = 'nodejs';

/**
 * Instagram and Facebook image CDNs send `Cross-Origin-Resource-Policy:
 * same-origin`, so a browser on wildatlas cannot render them directly. This
 * route proxies only allowlisted social image hosts and re-serves the bytes
 * from our own origin.
 *
 * It is deliberately not a general-purpose proxy: any host outside the social
 * image allowlist is rejected before a request is made.
 */
const ALLOWED_HOSTS = [
  /(^|\.)instagram\.com$/i,
  /(^|\.)cdninstagram\.com$/i,
  /(^|\.)fbcdn\.net$/i,
  /(^|\.)ytimg\.com$/i,
  /(^|\.)youtube\.com$/i,
  /(^|\.)ggpht\.com$/i,
];

const isAllowed = (url: URL): boolean =>
  (url.protocol === 'https:' || url.protocol === 'http:') &&
  ALLOWED_HOSTS.some((pattern) => pattern.test(url.hostname));

export async function GET(request: NextRequest): Promise<Response> {
  const raw = request.nextUrl.searchParams.get('url')?.trim();
  if (!raw) return new Response(null, { status: 400 });

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!isAllowed(target)) {
    return new Response(null, { status: 403 });
  }

  try {
    const upstream = await fetch(target, {
      redirect: 'follow',
      cache: 'force-cache',
      headers: {
        accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        ...(/(^|\.)instagram\.com$/i.test(target.hostname)
          ? { referer: 'https://www.instagram.com/' }
          : {}),
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!upstream.ok || !upstream.body) {
      return new Response(null, { status: upstream.status || 502 });
    }

    // Re-check after redirects so an allowlisted URL cannot bounce the proxy
    // onto an unrelated host.
    try {
      if (!isAllowed(new URL(upstream.url))) {
        return new Response(null, { status: 403 });
      }
    } catch {
      return new Response(null, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') ?? '';
    if (contentType && !contentType.startsWith('image/')) {
      return new Response(null, { status: 502 });
    }

    const length = Number(upstream.headers.get('content-length') ?? '0');
    if (Number.isFinite(length) && length > 12 * 1024 * 1024) {
      return new Response(null, { status: 413 });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'content-type': contentType || 'image/jpeg',
        'cache-control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        'cross-origin-resource-policy': 'cross-origin',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
