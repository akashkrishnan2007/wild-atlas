import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { env } from '@/lib/env';
import { encodeGeohash, secondsToMinutes } from '@/lib/geo';
import { num, toRows } from '@/db/queries/util';

/**
 * Route cache is keyed by a geohash7 cell and a place. Only the winners of a
 * digest are routed, never the full candidate set. A cache hit is a single
 * indexed read; a miss is one ORS pair call and an upsert.
 */
export const routeDistanceMeters = async (input: {
  originLat: number;
  originLon: number;
  placeId: string;
  destinationLat: number;
  destinationLon: number;
}): Promise<number | null> => {
  const geohash7 = encodeGeohash(input.originLat, input.originLon, 7);

  const cached = await db.execute(sql`
    SELECT road_km
    FROM route_cache
    WHERE geohash7 = ${geohash7}
      AND place_id = ${input.placeId}::uuid
      AND expires_at > now()
    LIMIT 1
  `);
  const cachedRow = toRows<{ road_km: unknown }>(cached)[0];
  if (cachedRow) {
    const km = num(cachedRow.road_km);
    return km === null ? null : km * 1000;
  }

  if (!env.ORS_API_KEY) return null;

  try {
    const response = await fetch(env.ORS_MATRIX_URL, {
      method: 'POST',
      headers: {
        authorization: env.ORS_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        locations: [
          [input.originLon, input.originLat],
          [input.destinationLon, input.destinationLat],
        ],
        sources: [0],
        destinations: [1],
        metrics: ['distance', 'duration'],
        units: 'm',
      }),
      cache: 'no-store',
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as {
      distances?: number[][];
      durations?: number[][];
    };
    const metres = payload.distances?.[0]?.[0];
    const seconds = payload.durations?.[0]?.[0];
    if (!Number.isFinite(metres) || metres === undefined) return null;

    const roadKm = Math.round(Number(metres) / 100) / 10;
    const driveMinutes = secondsToMinutes(Number(seconds ?? 0));
    await db.execute(sql`
      INSERT INTO route_cache (
        geohash7, place_id, road_km, drive_minutes, engine, computed_at, expires_at
      )
      VALUES (
        ${geohash7}, ${input.placeId}::uuid, ${roadKm}, ${driveMinutes},
        'ors-driving-car-v2', now(), now() + interval '30 minutes'
      )
      ON CONFLICT (geohash7, place_id) DO UPDATE
        SET road_km = EXCLUDED.road_km,
            drive_minutes = EXCLUDED.drive_minutes,
            engine = EXCLUDED.engine,
            computed_at = now(),
            expires_at = now() + interval '30 minutes'
    `);
    return Number(metres);
  } catch {
    return null;
  }
};
