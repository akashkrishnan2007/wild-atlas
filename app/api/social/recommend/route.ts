import { NextRequest } from 'next/server';
import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { deviceCookie, ensureDevice, parseJsonBody, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { FACETS, type Facet } from '@/lib/taxonomy';
import { getSocialRecommendations } from '@/lib/social/recommend';

export const runtime = 'nodejs';
export const maxDuration = 300;

const postSchema = z.object({
  query: z.string().max(200).optional(),
  instagramUrl: z.string().url().max(500).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  radiusM: z.union([z.literal(5000), z.literal(10000), z.literal(15000), z.literal(25000)]).optional(),
  facets: z.array(z.enum(FACETS)).max(7).optional(),
});

export async function GET(request: NextRequest): Promise<Response> {
  return runApi('GET /api/social/recommend', request, async () => {
    const device = ensureDevice(request);
    const { headers: rateHeaders } = await enforceRateLimit(
      `social-rec:${device.id}`,
      RATE_RULES.search,
    );

    const sp = request.nextUrl.searchParams;
    const q = sp.get('q')?.trim() || undefined;
    const instagramUrl = sp.get('url')?.trim() || sp.get('instagramUrl')?.trim() || undefined;
    const latRaw = sp.get('lat');
    const lonRaw = sp.get('lon');
    const lat = latRaw !== null && Number.isFinite(Number(latRaw)) ? Number(latRaw) : undefined;
    const lon = lonRaw !== null && Number.isFinite(Number(lonRaw)) ? Number(lonRaw) : undefined;
    const radiusNum = Number(sp.get('radiusM'));
    const radiusM = ([5000, 10000, 15000, 25000] as const).includes(
      radiusNum as 5000 | 10000 | 15000 | 25000,
    )
      ? (radiusNum as 5000 | 10000 | 15000 | 25000)
      : undefined;

    const facetsParam = sp.get('facets');
    const facets = facetsParam
      ? facetsParam
          .split(',')
          .filter((f): f is Facet => (FACETS as readonly string[]).includes(f))
      : undefined;

    const data = await getSocialRecommendations({
      query: q,
      instagramUrl,
      lat,
      lon,
      radiusM,
      facets,
    });

    const response = jsonResponse(data, {
      cache: CACHE_CONTROL.noStore,
      headers: rateHeaders,
    });
    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/social/recommend', request, async () => {
    const body = postSchema.parse(await parseJsonBody(request, 8 * 1024));
    const device = ensureDevice(request);
    const { headers: rateHeaders } = await enforceRateLimit(
      `social-rec:${device.id}`,
      RATE_RULES.search,
    );

    const data = await getSocialRecommendations(body);

    const response = jsonResponse(data, {
      cache: CACHE_CONTROL.noStore,
      headers: rateHeaders,
    });
    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
