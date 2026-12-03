import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { place } from '@/db/schema/place';
import { badRequest, runApi } from '@/lib/api/errors';
import { getDeviceId, deviceRateKey, ipHash } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getPlaceMedia } from '@/lib/media/discover';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return runApi('GET /api/places/[slug]/media', request, async () => {
    const { slug } = await context.params;
    if (!/^[a-z0-9-]+$/.test(slug)) {
      throw badRequest('The slug is not valid.', [{ path: 'slug', message: 'Invalid slug.' }]);
    }

    const deviceId = getDeviceId(request);
    const key = deviceId ? deviceRateKey(deviceId, 'mediaSpot') : ipHash(request);
    const { headers } = await enforceRateLimit(key, RATE_RULES.mediaSpot);

    if (/^google-/.test(slug)) {
      return jsonResponse(
        { slug, spots: [], media: [], count: 0, generatedAt: new Date().toISOString() },
        { cache: CACHE_CONTROL.publicRead, headers },
      );
    }

    const rows = await db
      .select({ id: place.id })
      .from(place)
      .where(eq(place.slug, slug))
      .limit(1);
    const placeId = rows[0]?.id;
    if (!placeId) {
      return jsonResponse(
        { slug, spots: [], media: [], count: 0, generatedAt: new Date().toISOString() },
        { cache: CACHE_CONTROL.publicRead, headers },
      );
    }

    const spots = await getPlaceMedia(placeId);
    const media = spots.flatMap((spot) => spot.media).slice(0, 120);

    return jsonResponse(
      {
        slug,
        spots,
        media,
        count: media.length,
        generatedAt: new Date().toISOString(),
      },
      {
        cache: CACHE_CONTROL.publicRead,
        headers: { ...headers, 'x-wild-atlas-tag': `media:place:${slug}` },
      },
    );
  });
}
