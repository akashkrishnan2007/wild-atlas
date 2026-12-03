import { z } from 'zod';
import { badRequest, runApi } from '@/lib/api/errors';
import { deviceRateKey, getDeviceId, getLang, ipHash, parseJsonBody } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { discoverMedia } from '@/lib/media/discover';

export const runtime = 'nodejs';
export const maxDuration = 60;

const platformSchema = z.enum(['instagram', 'facebook', 'youtube']);

const discoverSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  radiusM: z.number().int().min(1_000).max(60_000).default(25_000),
  q: z.string().trim().max(120).optional(),
  platforms: z.array(platformSchema).min(1).max(3).optional(),
  force: z.boolean().optional(),
});

const fromQuery = (request: Request) => {
  const url = new URL(request.url);
  const lat = url.searchParams.get('lat');
  const lon = url.searchParams.get('lon');
  const radiusM = url.searchParams.get('radiusM') ?? url.searchParams.get('radius');
  const q = url.searchParams.get('q') ?? undefined;
  const platforms = url.searchParams.getAll('platform');
  const force = url.searchParams.get('force');

  if (lat === null || lon === null) {
    throw badRequest('lat and lon are required.');
  }

  return discoverSchema.parse({
    lat: Number(lat),
    lon: Number(lon),
    ...(radiusM ? { radiusM: Number(radiusM) } : {}),
    ...(q ? { q } : {}),
    ...(platforms.length
      ? { platforms: platforms.map((platform) => platformSchema.parse(platform)) }
      : {}),
    ...(force === null ? {} : { force: force === '1' || force === 'true' }),
  });
};

const execute = async (request: Request, input: z.infer<typeof discoverSchema>) => {
  const deviceId = getDeviceId(request);
  const key = deviceId ? deviceRateKey(deviceId, 'mediaDiscover') : ipHash(request);
  const { headers } = await enforceRateLimit(key, RATE_RULES.mediaDiscover);

  const result = await discoverMedia({
    center: { lat: input.lat, lon: input.lon },
    radiusM: input.radiusM,
    query: input.q ?? null,
    platforms: input.platforms,
    force: input.force,
    limit: 48,
    maxScrapes: 3,
  });

  return jsonResponse(
    { ...result, lang: getLang(request) },
    {
      cache: CACHE_CONTROL.noStore,
      headers: {
        ...headers,
        'x-wild-atlas-tag': `media:${input.lat.toFixed(3)},${input.lon.toFixed(3)}`,
      },
    },
  );
};

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/media/discover', request, async () =>
    execute(request, fromQuery(request)),
  );
}

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/media/discover', request, async () =>
    execute(request, discoverSchema.parse(await parseJsonBody(request, 4 * 1024))),
  );
}
