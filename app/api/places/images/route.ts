import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { parseJsonBody } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { resolveFastPlaceImageUrl } from '@/lib/media/online-images';

export const runtime = 'nodejs';

const batchSchema = z.object({
  places: z
    .array(
      z.object({
        key: z.string().min(1).max(160),
        slug: z.string().max(160).optional(),
        name: z.string().min(1).max(200),
        lat: z.number().min(-90).max(90).nullable().optional(),
        lon: z.number().min(-180).max(180).nullable().optional(),
        facets: z.array(z.string().max(40)).max(7).optional(),
      }),
    )
    .min(1)
    .max(30),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/places/images', request, async () => {
    const body = batchSchema.parse(await parseJsonBody(request, 24 * 1024));
    const images: Record<string, string | null> = {};

    const deadline = new Promise<void>((resolve) => {
      setTimeout(resolve, 4_500);
    });

    await Promise.race([
      Promise.allSettled(
        body.places.map(async (item) => {
          const resolved = await resolveFastPlaceImageUrl({
            slug: item.slug,
            name: item.name,
            lat: item.lat ?? null,
            lon: item.lon ?? null,
            facets: item.facets ?? [],
          }).catch(() => null);
          images[item.key] = resolved;
        }),
      ),
      deadline,
    ]);

    return jsonResponse({ ok: true, images }, { cache: CACHE_CONTROL.noStore });
  });
}
