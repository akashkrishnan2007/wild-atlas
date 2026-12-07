import { badRequest, runApi } from '@/lib/api/errors';
import { ipHash } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { jsonResponse } from '@/lib/api/respond';
import { runProbe } from '@/lib/probe/probe';

export const runtime = 'nodejs';
export const maxDuration = 30;

const PROBE_CACHE = 'public, s-maxage=900, stale-while-revalidate=3600';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/probe', request, async () => {
    const url = new URL(request.url);
    const latRaw = url.searchParams.get('lat');
    const lonRaw = url.searchParams.get('lon');
    const nameRaw = url.searchParams.get('name');

    const lat = latRaw === null ? Number.NaN : Number(latRaw);
    const lon = lonRaw === null ? Number.NaN : Number(lonRaw);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw badRequest("Query parameter 'lat' must be a number between -90 and 90.", [
        { path: 'lat', message: 'Invalid latitude.' },
      ]);
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      throw badRequest("Query parameter 'lon' must be a number between -180 and 180.", [
        { path: 'lon', message: 'Invalid longitude.' },
      ]);
    }
    if (nameRaw !== null && nameRaw.length > 120) {
      throw badRequest("Query parameter 'name' must be at most 120 characters.", [
        { path: 'name', message: 'Too long.' },
      ]);
    }

    const { headers } = await enforceRateLimit(ipHash(request), RATE_RULES.probe);
    const result = await runProbe({ lat, lon, name: nameRaw });

    return jsonResponse(result, {
      cache: PROBE_CACHE,
      headers,
    });
  });
}
