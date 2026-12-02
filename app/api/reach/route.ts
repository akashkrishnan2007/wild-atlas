import { badRequest, notFound, runApi, unprocessable } from '@/lib/api/errors';
import { parseFacets, parseWithin } from '@/lib/api/query';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getReach } from '@/db/queries/reach';
import type { ReachResponse } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/reach', request, async () => {
    const url = new URL(request.url);
    const townSlug = url.searchParams.get('town');
    if (!townSlug) {
      throw badRequest("Query parameter 'town' is required.", [
        { path: 'town', message: 'Required.' },
      ]);
    }
    if (!/^[a-z0-9-]+$/.test(townSlug)) {
      throw badRequest("Query parameter 'town' must be a town slug.", [
        { path: 'town', message: 'Invalid slug.' },
      ]);
    }

    const within = parseWithin(url.searchParams.get('within'));
    if (within === null) {
      throw badRequest("Query parameter 'within' is required.", [
        { path: 'within', message: 'Required.' },
      ]);
    }

    const facets = parseFacets(url.searchParams.get('facets'));
    const result = await getReach({ townSlug, withinMinutes: within, facets });

    if (result.status === 'not_found') throw notFound('Town not found.');
    if (result.status === 'matrix_unavailable') throw unprocessable('MATRIX_UNAVAILABLE');

    const body: ReachResponse = {
      town: result.town,
      withinMinutes: result.withinMinutes,
      count: result.count,
      places: result.places,
      hull: result.hull,
      hullLabel: result.hullLabel,
      matrix: result.matrix,
    };

    return jsonResponse(body, { cache: CACHE_CONTROL.publicRead });
  });
}
