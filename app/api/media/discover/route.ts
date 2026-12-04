import { runApi, badRequest } from '@/lib/api/errors';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { deviceCookie, ensureDevice, ipHash } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { discoverMedia } from '@/lib/media/discover';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/media/discover', request, async () => {
    const device = ensureDevice(request);
    const key = `media-discover:${device.id}`;
    const { headers: rateHeaders } = await enforceRateLimit(key, RATE_RULES.search);

    const url = new URL(request.url);
    const lat = Number(url.searchParams.get('lat'));
    const lon = Number(url.searchParams.get('lon'));
    const radiusM = Number(url.searchParams.get('radiusM') ?? 10000);
    const query = url.searchParams.get('q')?.trim() || null;
    const force = url.searchParams.get('force') === 'true';
    const platformsParam = url.searchParams.get('platforms');

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw badRequest('Valid lat/lon required.', [{ path: 'lat,lon', message: 'Coordinates required.' }]);
    }

    const platforms = (platformsParam
      ?.split(',')
      .filter((p): p is 'instagram' | 'facebook' | 'youtube' =>
        ['instagram', 'facebook', 'youtube'].includes(p),
      ) ?? ['instagram', 'facebook', 'youtube']) as Array<'instagram' | 'facebook' | 'youtube'>;

    const data = await discoverMedia({
      center: { lat, lon },
      radiusM: Math.min(Math.max(radiusM, 1000), 50000),
      query,
      platforms,
      force,
      limit: 30,
      maxScrapes: 20,
    });

    const response = jsonResponse(data, {
      cache: CACHE_CONTROL.noStore,
      headers: rateHeaders,
    });
    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}

import { withSetCookie } from '@/lib/api/request';