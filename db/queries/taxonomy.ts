import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { CORRIDORS } from '@/lib/taxonomy';
import { toRows } from './util';

export type CorridorCount = { slug: string; places: number };

export const countCorridorPlaces = async (): Promise<Record<string, number>> => {
  const slugs = CORRIDORS.map((corridor) => corridor.slug);
  const minLons = CORRIDORS.map((corridor) => corridor.bbox[0]);
  const minLats = CORRIDORS.map((corridor) => corridor.bbox[1]);
  const maxLons = CORRIDORS.map((corridor) => corridor.bbox[2]);
  const maxLats = CORRIDORS.map((corridor) => corridor.bbox[3]);

  const result = await db.execute(sql`
    SELECT c.slug, count(p.id)::int AS places
    FROM unnest(
      ${slugs}::text[],
      ${minLons}::float8[],
      ${minLats}::float8[],
      ${maxLons}::float8[],
      ${maxLats}::float8[]
    ) AS c(slug, min_lon, min_lat, max_lon, max_lat)
    LEFT JOIN public_place p
      ON ST_Intersects(
        p.access_point::geometry,
        ST_MakeEnvelope(c.min_lon, c.min_lat, c.max_lon, c.max_lat, 4326)
      )
    GROUP BY c.slug
  `);

  const counts: Record<string, number> = {};
  for (const corridor of CORRIDORS) counts[corridor.slug] = 0;
  for (const row of toRows<CorridorCount>(result)) counts[row.slug] = Number(row.places) || 0;
  return counts;
};
