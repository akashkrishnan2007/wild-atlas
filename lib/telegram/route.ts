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
        'ors-driving-car-v2', now(), now() + interval '24 hours'
      )
      ON CONFLICT (geohash7, place_id) DO UPDATE
        SET road_km = EXCLUDED.road_km,
            drive_minutes = EXCLUDED.drive_minutes,
            engine = EXCLUDED.engine,
            computed_at = now(),
            expires_at = now() + interval '24 hours'
    `);
    return Number(metres);
  } catch {
    return null;
  }
};

export type RouteMetric = { roadKm: number; driveMinutes: number; cached: boolean };

/**
 * Batch-resolves road distance and driving minutes for shortlisted nearby places,
 * reusing 24-hour cached geohash7 entries and batching uncached pairs in a single ORS call.
 */
export const routeMetricsForShortlist = async (
  origin: { lat: number; lon: number },
  destinations: Array<{ placeId: string; lat: number; lon: number }>,
): Promise<Map<string, RouteMetric>> => {
  const metrics = new Map<string, RouteMetric>();
  if (destinations.length === 0) return metrics;

  const geohash7 = encodeGeohash(origin.lat, origin.lon, 7);
  const placeIds = destinations.map((d) => d.placeId);

  try {
    const cached = await db.execute(sql`
      SELECT place_id::text AS place_id, road_km, drive_minutes
      FROM route_cache
      WHERE geohash7 = ${geohash7}
        AND place_id = ANY(${placeIds}::uuid[])
        AND expires_at > now()
    `);
    for (const row of toRows<{ place_id: string; road_km: unknown; drive_minutes: unknown }>(cached)) {
      const roadKm = num(row.road_km);
      const mins = num(row.drive_minutes);
      if (roadKm !== null && mins !== null) {
        metrics.set(row.place_id, { roadKm, driveMinutes: Math.round(mins), cached: true });
      }
    }
  } catch {
    // Non-fatal if cache read skips
  }

  const missing = destinations.filter((d) => !metrics.has(d.placeId));
  if (missing.length === 0 || !env.ORS_API_KEY) return metrics;

  try {
    const response = await fetch(env.ORS_MATRIX_URL, {
      method: 'POST',
      headers: {
        authorization: env.ORS_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        locations: [
          [origin.lon, origin.lat],
          ...missing.map((m) => [m.lon, m.lat]),
        ],
        sources: [0],
        destinations: missing.map((_, idx) => idx + 1),
        metrics: ['distance', 'duration'],
        units: 'm',
      }),
      cache: 'no-store',
    });
    if (!response.ok) return metrics;

    const payload = (await response.json()) as {
      distances?: number[][];
      durations?: number[][];
    };
    const distances = payload.distances?.[0] ?? [];
    const durations = payload.durations?.[0] ?? [];

    for (let i = 0; i < missing.length; i += 1) {
      const metres = distances[i];
      const seconds = durations[i];
      if (!Number.isFinite(metres)) continue;
      const roadKm = Math.round(Number(metres) / 100) / 10;
      const driveMinutes = secondsToMinutes(Number(seconds ?? 0));
      metrics.set(missing[i].placeId, { roadKm, driveMinutes, cached: false });

      await db.execute(sql`
        INSERT INTO route_cache (
          geohash7, place_id, road_km, drive_minutes, engine, computed_at, expires_at
        )
        VALUES (
          ${geohash7}, ${missing[i].placeId}::uuid, ${roadKm}, ${driveMinutes},
          'ors-driving-car-v2', now(), now() + interval '24 hours'
        )
        ON CONFLICT (geohash7, place_id) DO UPDATE
          SET road_km = EXCLUDED.road_km,
              drive_minutes = EXCLUDED.drive_minutes,
              engine = EXCLUDED.engine,
              computed_at = now(),
              expires_at = now() + interval '24 hours'
      `);
    }
  } catch {
    // Keep crow-distance ranking if ORS fails
  }

  return metrics;
};
