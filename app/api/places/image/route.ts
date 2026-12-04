import { NextRequest } from 'next/server';
import { fetchOnlinePlaceImages } from '@/lib/media/online-images';

export const runtime = 'nodejs';

const ALLOWED_PROXY_HOSTS = [
  /(^|\.)wikimedia\.org$/i,
  /(^|\.)wikipedia\.org$/i,
  /(^|\.)staticflickr\.com$/i,
  /(^|\.)openverse\.org$/i,
  /(^|\.)ytimg\.com$/i,
  /(^|\.)unsplash\.com$/i,
  /(^|\.)pexels\.com$/i,
  /(^|\.)archive\.org$/i,
  /(^|\.)googleusercontent\.com$/i,
  /(^|\.)ggpht\.com$/i,
];

const isSafeImageUrl = (raw: string): URL | null => {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[::1?\])/i.test(parsed.hostname)) {
      return null;
    }
    if (!ALLOWED_PROXY_HOSTS.some((re) => re.test(parsed.hostname))) return null;
    return parsed;
  } catch {
    return null;
  }
};

const DIRECT_CDN_REDIRECT_HOSTS = [
  /(^|\.)wikimedia\.org$/i,
  /(^|\.)wikipedia\.org$/i,
  /(^|\.)ytimg\.com$/i,
  /(^|\.)ggpht\.com$/i,
  /(^|\.)r2\.cloudflarestorage\.com$/i,
];

const unwrapProxyUrl = (candidate: string): string => {
  if (!candidate.startsWith('/api/places/image?')) return candidate;
  try {
    const parsed = new URL(candidate, 'https://localhost');
    return parsed.searchParams.get('url') ?? candidate;
  } catch {
    return candidate;
  }
};

async function streamImage(target: URL): Promise<Response> {
  try {
    const upstream = await fetch(target, {
      redirect: 'follow',
      cache: 'force-cache',
      headers: {
        accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'user-agent':
          'WildAtlasFieldCompanion/1.0 (https://travelseek.workers.dev)',
      },
      signal: AbortSignal.timeout(8_000),
    });

    if (!upstream.ok || !upstream.body) {
      return new Response(null, { status: upstream.status || 502 });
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
        'cache-control': 'public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400',
        'cross-origin-resource-policy': 'cross-origin',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}

export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const rawMode = params.get('raw') === '1' || params.get('img') === '1';
  const explicitUrl = params.get('url')?.trim();

  if (explicitUrl) {
    const target = isSafeImageUrl(explicitUrl);
    if (!target) return new Response(null, { status: 403 });
    return streamImage(target);
  }

  const name = params.get('name')?.trim();
  const slug = params.get('slug')?.trim() || undefined;
  if (!name) {
    return Response.json({ error: 'Missing place name' }, { status: 400 });
  }

  const latParam = params.get('lat');
  const lonParam = params.get('lon');
  const lat = latParam !== null && latParam !== '' ? Number(latParam) : null;
  const lon = lonParam !== null && lonParam !== '' ? Number(lonParam) : null;
  const facets = (params.get('facets') ?? '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);
  const limitParam = Number(params.get('limit') ?? '3');
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 6) : 3;

  const images = await fetchOnlinePlaceImages({
    slug,
    name,
    lat: Number.isFinite(lat) ? lat : null,
    lon: Number.isFinite(lon) ? lon : null,
    facets,
    limit: rawMode ? 1 : limit,
    fast: rawMode,
  });

  if (rawMode) {
    for (const img of images) {
      const unwrapped = unwrapProxyUrl(img.url);
      if (unwrapped.startsWith('/api/places/photo?')) {
        return Response.redirect(new URL(unwrapped, request.nextUrl.origin), 302);
      }
      const target = isSafeImageUrl(unwrapped);
      if (!target) continue;
      if (DIRECT_CDN_REDIRECT_HOSTS.some((re) => re.test(target.hostname))) {
        return new Response(null, {
          status: 302,
          headers: {
            location: target.toString(),
            'cache-control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
          },
        });
      }
      const streamed = await streamImage(target);
      if (streamed.ok) return streamed;
    }
    return new Response(null, {
      status: 404,
      headers: { 'cache-control': 'public, max-age=300, s-maxage=300' },
    });
  }

  return Response.json(
    { ok: true, image: images[0] ?? null, images },
    {
      headers: {
        'cache-control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
      },
    },
  );
}
