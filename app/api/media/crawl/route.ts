import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { parseJsonBody, requireCronAuth } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { discoverMedia } from '@/lib/media/discover';

export const runtime = 'nodejs';
export const maxDuration = 300;

const pointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  radiusM: z.number().int().min(1_000).max(60_000).default(40_000),
  q: z.string().trim().max(120).optional(),
});

const crawlSchema = z.object({
  points: z.array(pointSchema).min(1).max(8),
  platforms: z.array(z.enum(['instagram', 'facebook', 'youtube'])).min(1).max(3).optional(),
  force: z.boolean().default(true),
  limit: z.number().int().min(12).max(120).default(80),
  maxScrapes: z.number().int().min(0).max(12).default(6),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/media/crawl', request, async () => {
    requireCronAuth(request);
    const body = crawlSchema.parse(await parseJsonBody(request, 8 * 1024));

    const results = [];
    for (const point of body.points) {
      const result = await discoverMedia({
        center: { lat: point.lat, lon: point.lon },
        radiusM: point.radiusM,
        query: point.q ?? null,
        platforms: body.platforms,
        force: body.force,
        limit: body.limit,
        maxScrapes: body.maxScrapes,
      });
      results.push({
        center: result.center,
        radiusM: result.radiusM,
        inRegion: result.inRegion,
        stats: result.stats,
        providers: result.providers,
        message: result.message ?? null,
      });
    }

    return jsonResponse(
      { ok: true, results, generatedAt: new Date().toISOString() },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
