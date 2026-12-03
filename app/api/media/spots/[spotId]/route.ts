import { runApi, notFound } from '@/lib/api/errors';
import { deviceRateKey, getDeviceId, ipHash } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { jsonResponse } from '@/lib/api/respond';
import { getMediaSpot, getMediaSpotBySlug } from '@/lib/media/discover';
import { isUuid } from '@/lib/api/request';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ spotId: string }> },
): Promise<Response> {
  return runApi('GET /api/media/spots/[spotId]', request, async () => {
    const { spotId } = await context.params;
    const deviceId = getDeviceId(request);
    const key = deviceId ? deviceRateKey(deviceId, 'mediaSpot') : ipHash(request);
    const { headers } = await enforceRateLimit(key, RATE_RULES.mediaSpot);

    const url = new URL(request.url);
    const lat = Number(url.searchParams.get('lat'));
    const lon = Number(url.searchParams.get('lon'));
    const center =
      Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined;

    const spot = isUuid(spotId)
      ? await getMediaSpot(spotId, center)
      : await getMediaSpotBySlug(spotId, center);
    if (!spot) throw notFound('Social spot not found.');

    return jsonResponse(
      { spot, count: spot.media.length, generatedAt: new Date().toISOString() },
      {
        cache: 'public, s-maxage=60, stale-while-revalidate=300',
        headers,
      },
    );
  });
}
