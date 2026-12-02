import { convexHull, type GeoJsonPolygon } from '@/lib/geo';
import type { Facet, TownService } from '@/lib/taxonomy';
import type { Localized, PlaceCard } from '@/lib/types';
import { listPlaceCards } from './places';
import { getTownBySlug, getTownMatrixInfo } from './towns';
import { localized } from './util';

export type ReachResult =
  | {
      status: 'ok';
      town: {
        slug: string;
        name: Localized;
        services: TownService[];
        isGateway: boolean;
      };
      withinMinutes: number;
      count: number;
      places: PlaceCard[];
      hull: GeoJsonPolygon | null;
      hullLabel: 'approximate reach';
      matrix: { computedAt: string | null; stale: boolean; engine: string };
    }
  | { status: 'not_found' }
  | { status: 'matrix_unavailable' };

export const getReach = async (options: {
  townSlug: string;
  withinMinutes: number;
  facets: Facet[];
}): Promise<ReachResult> => {
  const town = await getTownBySlug(options.townSlug);
  if (!town) return { status: 'not_found' };

  const matrix = await getTownMatrixInfo(town.id);
  if (matrix.total === 0) return { status: 'matrix_unavailable' };

  const places = await listPlaceCards({
    town: { id: town.id, slug: town.slug },
    withinMinutes: options.withinMinutes,
    facets: options.facets,
    limit: 50,
  });

  const hull = convexHull(places.map((place) => place.accessPoint));

  return {
    status: 'ok',
    town: {
      slug: town.slug,
      name: localized(town.name_en, town.name_ta),
      services: town.services,
      isGateway: town.is_gateway,
    },
    withinMinutes: options.withinMinutes,
    count: places.length,
    places,
    hull,
    hullLabel: 'approximate reach',
    matrix: {
      computedAt: matrix.computedAt,
      stale: matrix.stale,
      engine: matrix.engine ?? 'unknown',
    },
  };
};
