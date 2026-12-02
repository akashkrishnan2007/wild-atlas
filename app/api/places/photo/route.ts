import { NextRequest } from 'next/server';
import { env } from '@/lib/env';

export const runtime = 'nodejs';

export async function GET(request: NextRequest): Promise<Response> {
  const ref = request.nextUrl.searchParams.get('ref')?.trim();
  const maxWidth = Number(request.nextUrl.searchParams.get('maxwidth') ?? '800');
  const safeWidth = Number.isFinite(maxWidth) ? Math.min(Math.max(Math.round(maxWidth), 100), 1600) : 800;

  if (!ref || !env.GOOGLE_PLACES_API_KEY) {
    return new Response(null, { status: 404 });
  }

  const upstreamUrl = ref.startsWith('places/')
    ? `https://places.googleapis.com/v1/${ref}/media?maxWidthPx=${safeWidth}&key=${encodeURIComponent(env.GOOGLE_PLACES_API_KEY)}`
    : `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${safeWidth}&photo_reference=${encodeURIComponent(ref)}&key=${encodeURIComponent(env.GOOGLE_PLACES_API_KEY)}`;

  try {
    const upstream = await fetch(upstreamUrl, { redirect: 'follow', cache: 'force-cache' });
    if (!upstream.ok || !upstream.body) {
      return new Response(null, { status: upstream.status || 502 });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        'content-type': upstream.headers.get('content-type') ?? 'image/jpeg',
        'cache-control': 'public, max-age=86400, s-maxage=86400',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
