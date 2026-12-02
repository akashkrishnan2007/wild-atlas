import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { deviceRateKey, getDeviceId, ipHash, parseJsonBody } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { RADIUS_VALUES } from '@/lib/api/query';
import { convexHull, inRegion } from '@/lib/geo';
import { FACETS } from '@/lib/taxonomy';
import { getNearbyPlaceCards } from '@/db/queries/places';
import type { NearbyResponse } from '@/lib/types';

export const runtime = 'nodejs';

const nearbySchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  radiusM: z.union([z.literal(5000), z.literal(10000), z.literal(15000), z.literal(25000)]),
  facets: z.array(z.enum(FACETS)).max(7).optional(),
  lang: z.enum(['en', 'ta']).optional(),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/nearby', request, async () => {
    const parsed = nearbySchema.parse(await parseJsonBody(request, 2 * 1024));

    const deviceId = getDeviceId(request);
    const key = deviceId ? deviceRateKey(deviceId, 'nearby') : ipHash(request);
    const { headers: rateHeaders } = await enforceRateLimit(key, RATE_RULES.nearby);

    const meta = { radiusM: parsed.radiusM, generatedAt: new Date().toISOString() };

    if (!inRegion(parsed.lat, parsed.lon)) {
      const body: NearbyResponse = {
        inRegion: false,
        count: 0,
        places: [],
        hull: null,
        meta,
      };
      return jsonResponse(body, { cache: CACHE_CONTROL.noStore, headers: rateHeaders });
    }

    const places = await getNearbyPlaceCards({
      lat: parsed.lat,
      lon: parsed.lon,
      radiusM: parsed.radiusM,
      facets: parsed.facets ?? [],
      limit: 50,
    });

    const body: NearbyResponse = {
      inRegion: true,
      count: places.length,
      places,
      hull: convexHull(places.map((place) => place.accessPoint)),
      meta,
    };

    return jsonResponse(body, { cache: CACHE_CONTROL.noStore, headers: rateHeaders });
  });
}

// RADIUS_CHOICES is re-exported from @/lib/api/query
