import { badRequest, notFound, runApi, unprocessable } from '@/lib/api/errors';
import {
  bboxTuple,
  parseBboxParam,
  parseFacets,
  parseLimit,
  parseWithin,
} from '@/lib/api/query';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getTownBySlug, getTownMatrixInfo } from '@/db/queries/towns';
import { listPlaceCards } from '@/db/queries/places';
import type { PlacesResponse } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/places', request, async () => {
    const url = new URL(request.url);
    const townSlug = url.searchParams.get('town');
    if (townSlug !== null && !/^[a-z0-9-]+$/.test(townSlug)) {
      throw badRequest("Query parameter 'town' must be a town slug.", [
        { path: 'town', message: 'Invalid slug.' },
      ]);
    }

    const within = parseWithin(url.searchParams.get('within'), 60);
    const facets = parseFacets(url.searchParams.get('facets'));
    const bbox = parseBboxParam(url.searchParams.get('bbox'));
    const { limit, clamped } = parseLimit(url.searchParams.get('limit'));

    let town: { id: string; slug: string } | null = null;
    let matrixStale = false;

    if (townSlug) {
      const townRow = await getTownBySlug(townSlug);
      if (!townRow) throw notFound('Town not found.');
      const matrix = await getTownMatrixInfo(townRow.id);
      if (matrix.total === 0) throw unprocessable('MATRIX_UNAVAILABLE');
      matrixStale = matrix.stale;
      town = { id: townRow.id, slug: townRow.slug };
    }

    const places = await listPlaceCards({
      town,
      withinMinutes: town ? within : null,
      facets,
      bbox,
      limit,
    });

    const body: PlacesResponse = {
      count: places.length,
      filter: {
        town: town?.slug ?? null,
        withinMinutes: within,
        facets,
        bbox: bbox ? bboxTuple(bbox) : null,
      },
      places,
      meta: {
        generatedAt: new Date().toISOString(),
        matrixStale,
        clamped,
      },
    };

    return jsonResponse(body, { cache: CACHE_CONTROL.publicRead });
  });
}
