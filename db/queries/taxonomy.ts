import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { CORRIDORS, type Corridor } from '@/lib/taxonomy';
import { toRows } from './util';

export type CorridorCount = { slug: string; places: number };

/** The only shape the corridor counter needs. Kept tiny so it is unit-testable. */
export type CorridorPoint = { lon: number; lat: number };

/**
 * Counts points inside each corridor envelope in application code.
 *
 * The previous implementation passed five parallel JS arrays into a single
 * `unnest(...)` call. Drizzle renders arrays as `($1,$2,$3)::text[]`, i.e. a
 * record cast, which Postgres rejects with 42846. A corridor count is a cheap
 * operation over a small, cached set, so counting in JS removes both the
 * invalid cast and a whole class of array-binding bugs. Swap this for a
 * `VALUES` CTE only when the corpus outgrows a single query.
 */
export const countCorridorPoints = (
  points: CorridorPoint[],
  corridors: readonly Corridor[] = CORRIDORS,
): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const corridor of corridors) {
    const [minLon, minLat, maxLon, maxLat] = corridor.bbox;
    let places = 0;
    for (const point of points) {
      if (
        Number.isFinite(point.lon) &&
        Number.isFinite(point.lat) &&
        point.lon >= minLon &&
        point.lon <= maxLon &&
        point.lat >= minLat &&
        point.lat <= maxLat
      ) {
        places += 1;
      }
    }
    counts[corridor.slug] = places;
  }
  return counts;
};

export const countCorridorPlaces = async (): Promise<Record<string, number>> => {
  const result = await db.execute(sql`
    SELECT
      ST_X(access_point::geometry) AS lon,
      ST_Y(access_point::geometry) AS lat
    FROM public_place
    WHERE access_point IS NOT NULL
  `);

  const points = toRows<{ lon: unknown; lat: unknown }>(result)
    .map((row) => ({ lon: Number(row.lon), lat: Number(row.lat) }))
    .filter((point) => Number.isFinite(point.lon) && Number.isFinite(point.lat));

  return countCorridorPoints(points);
};
