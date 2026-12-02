import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { CORRIDOR_BY_SLUG } from '@/lib/taxonomy';
import type { Localized } from '@/lib/types';
import { int, iso, localized, toRows } from './util';

export type TripStatus = 'PLANNED' | 'CANCELLED' | 'COMPLETED';

export type TripRow = {
  id: string;
  device_id: string;
  corridor: string;
  starts_at: Date | string;
  ends_at: Date | string;
  status: TripStatus;
  created_at: Date | string;
  updated_at: Date | string;
};

export type TripStopDto = {
  slug: string;
  name: Localized;
  order: number;
  driveMinutes: number | null;
  notifiedAt: string | null;
};

export type TripDto = {
  tripId: string;
  corridor: string;
  corridorLabel: Localized;
  startsAt: string;
  endsAt: string;
  status: TripStatus;
  createdAt: string;
};

export const corridorLabel = (corridor: string): Localized =>
  CORRIDOR_BY_SLUG[corridor]?.label ?? { en: corridor, ta: corridor };

const mapTrip = (row: TripRow): TripDto => ({
  tripId: row.id,
  corridor: row.corridor,
  corridorLabel: corridorLabel(row.corridor),
  startsAt: iso(row.starts_at) ?? new Date(0).toISOString(),
  endsAt: iso(row.ends_at) ?? new Date(0).toISOString(),
  status: row.status,
  createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
});

export const getPlannedTrip = async (
  deviceId: string,
  corridor: string,
): Promise<TripRow | null> => {
  const result = await db.execute(sql`
    SELECT id, device_id, corridor, starts_at, ends_at, status, created_at, updated_at
    FROM trip
    WHERE device_id = ${deviceId}::uuid
      AND corridor = ${corridor}
      AND status = 'PLANNED'
    ORDER BY created_at DESC
    LIMIT 1
  `);
  return toRows<TripRow>(result)[0] ?? null;
};

export const getTripById = async (
  deviceId: string,
  tripId: string,
): Promise<TripRow | null> => {
  const result = await db.execute(sql`
    SELECT id, device_id, corridor, starts_at, ends_at, status, created_at, updated_at
    FROM trip
    WHERE id = ${tripId}::uuid
      AND device_id = ${deviceId}::uuid
    LIMIT 1
  `);
  return toRows<TripRow>(result)[0] ?? null;
};

export const insertTrip = async (input: {
  deviceId: string;
  corridor: string;
  startsAt: string;
  endsAt: string;
}): Promise<TripRow> => {
  const result = await db.execute(sql`
    INSERT INTO trip (device_id, corridor, starts_at, ends_at, status)
    VALUES (
      ${input.deviceId}::uuid,
      ${input.corridor},
      ${input.startsAt}::timestamptz,
      ${input.endsAt}::timestamptz,
      'PLANNED'
    )
    RETURNING id, device_id, corridor, starts_at, ends_at, status, created_at, updated_at
  `);
  const row = toRows<TripRow>(result)[0];
  if (!row) throw new Error('Trip insert returned no row');
  return row;
};

export const insertTripStops = async (tripId: string, corridor: string): Promise<number> => {
  const definition = CORRIDOR_BY_SLUG[corridor];
  if (!definition) return 0;
  const [minLon, minLat, maxLon, maxLat] = definition.bbox;

  const result = await db.execute(sql`
    INSERT INTO trip_stop (trip_id, place_id, stop_order, drive_minutes)
    SELECT
      ${tripId}::uuid,
      p.id,
      (row_number() OVER (
        ORDER BY pt.drive_minutes ASC NULLS LAST, p.name_en ASC
      ))::int,
      pt.drive_minutes
    FROM public_place p
    LEFT JOIN place_town pt
      ON pt.place_id = p.id
     AND pt.town_id = (SELECT id FROM town WHERE slug = ${definition.originTown} LIMIT 1)
    WHERE ST_Intersects(
      p.access_point::geometry,
      ST_MakeEnvelope(${minLon}, ${minLat}, ${maxLon}, ${maxLat}, 4326)
    )
    ORDER BY pt.drive_minutes ASC NULLS LAST, p.name_en ASC
    LIMIT 50
    RETURNING id
  `);
  return toRows<{ id: string }>(result).length;
};

export const getTripStops = async (tripId: string): Promise<TripStopDto[]> => {
  const result = await db.execute(sql`
    SELECT
      p.slug, p.name_en, p.name_ta,
      ts.stop_order, ts.drive_minutes, ts.notified_at
    FROM trip_stop ts
    JOIN public_place p ON p.id = ts.place_id
    WHERE ts.trip_id = ${tripId}::uuid
    ORDER BY ts.stop_order ASC
    LIMIT 100
  `);
  return toRows<{
    slug: string;
    name_en: string;
    name_ta: string;
    stop_order: number | null;
    drive_minutes: number | null;
    notified_at: unknown;
  }>(result).map((row) => ({
    slug: row.slug,
    name: localized(row.name_en, row.name_ta),
    order: int(row.stop_order) ?? 0,
    driveMinutes: int(row.drive_minutes),
    notifiedAt: iso(row.notified_at),
  }));
};

export const cancelTrip = async (deviceId: string, tripId: string): Promise<boolean> => {
  const result = await db.execute(sql`
    UPDATE trip
    SET status = 'CANCELLED', updated_at = now()
    WHERE id = ${tripId}::uuid
      AND device_id = ${deviceId}::uuid
      AND status <> 'CANCELLED'
    RETURNING id
  `);
  return toRows<{ id: string }>(result).length > 0;
};

export const hasActiveTrip = async (deviceId: string): Promise<boolean> => {
  const result = await db.execute(sql`
    SELECT 1
    FROM trip
    WHERE device_id = ${deviceId}::uuid
      AND status = 'PLANNED'
      AND starts_at <= now()
      AND ends_at >= now()
    LIMIT 1
  `);
  return toRows<unknown>(result).length > 0;
};

export const toTripDto = (row: TripRow): TripDto => mapTrip(row);
