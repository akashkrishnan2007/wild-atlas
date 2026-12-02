import { cached, TTL } from '@/lib/cache';
import { runApi } from '@/lib/api/errors';
import { getLang } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { countCorridorPlaces } from '@/db/queries/taxonomy';
import {
  ACCESS_META,
  ACCESS_STATUS,
  CORRIDORS,
  FACET_META,
  FACETS,
  LAST_MILE_SURFACE,
  TOWN_SERVICE,
} from '@/lib/taxonomy';
import type { TaxonomyResponse } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/taxonomy', request, async () => {
    const lang = getLang(request);
    const counts = await cached('taxonomy:corridor-counts', TTL.taxonomy, countCorridorPlaces);

    const body: TaxonomyResponse = {
      lang,
      facets: FACETS.map((facet) => ({
        key: facet,
        label: FACET_META[facet].en,
        labelTa: FACET_META[facet].ta,
        token: FACET_META[facet].token,
      })),
      accessStatuses: ACCESS_STATUS.map((status) => ({
        key: status,
        label: ACCESS_META[status].en,
        labelTa: ACCESS_META[status].ta,
        token: ACCESS_META[status].token,
      })),
      surfaces: LAST_MILE_SURFACE,
      services: TOWN_SERVICE,
      corridors: CORRIDORS.map((corridor) => ({
        slug: corridor.slug,
        label: corridor.label,
        places: counts[corridor.slug] ?? 0,
      })),
    };

    return jsonResponse(body, { cache: CACHE_CONTROL.publicRead });
  });
}
