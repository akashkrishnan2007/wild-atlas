import { notFound, runApi } from '@/lib/api/errors';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { isCorridorSlug } from '@/lib/taxonomy';
import { assertNoLocationKey, getPackManifest } from '@/lib/trip/manifest';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ corridor: string }> },
): Promise<Response> {
  return runApi('GET /api/trip/[corridor]/pack', request, async () => {
    const { corridor } = await context.params;
    if (!isCorridorSlug(corridor)) throw notFound('Corridor not found.');

    const manifest = await getPackManifest(corridor);
    if (!manifest) throw notFound('No pack has been built for this corridor.');

    assertNoLocationKey(manifest);
    return jsonResponse(manifest, { cache: CACHE_CONTROL.pack });
  });
}
