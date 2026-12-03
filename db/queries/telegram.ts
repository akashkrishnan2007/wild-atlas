import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { distanceBand } from '@/lib/geo';
import type { Facet } from '@/lib/taxonomy';
import type { RecommendationCandidate } from '@/lib/telegram/recommend';
import { mapPlaceCard, placeCardSelect, type PlaceCardRow } from './places';
import { int, iso, num, toRows } from './util';

export const getNearbyCandidates = async (options: {
  lat: number;
  lon: number;
  radiusM: number;
  facets: Facet[];
  timezone?: string;
  limit?: number;
}): Promise<RecommendationCandidate[]> => {
  const prefilterM = Math.round(options.radiusM * 1.4);
  const conditions: SQL[] = [
    sql`ST_DWithin(
      p.access_point,
      ST_SetSRID(ST_MakePoint(${options.lon}, ${options.lat}), 4326)::geography,
      ${prefilterM}
    )`,
    sql`is_recommendable(p.id, now(), ${options.timezone ?? 'Asia/Kolkata'})`,
  ];
  if (options.facets.length > 0) {
    conditions.push(sql`p.facets && ${options.facets}::text[]`);
  }

  const limit = Math.min(20, Math.max(1, options.limit ?? 20));
  const result = await db.execute(sql`
    ${placeCardSelect({ nearest: { lon: options.lon, lat: options.lat }, limit })}
    WHERE ${sql.join(conditions, sql` AND `)}
    ORDER BY crow_m ASC NULLS LAST, p.name_en ASC
    LIMIT ${limit}
  `);

  return toRows<PlaceCardRow>(result).map((row) => ({
    ...mapPlaceCard(row),
    id: row.id,
    distanceM: num(row.crow_m) ?? 0,
    obscurityScore: num(row.obscurity_score) ?? 0,
    narrativeScore: num(row.narrative_score) ?? 0,
    risingScore: num(row.rising_score) ?? 0,
  }));
};

export const getNotificationBudget = async (
  deviceId: string,
): Promise<{ sentToday: number; lastSentAt: string | null }> => {
  const result = await db.execute(sql`
    SELECT
      count(DISTINCT batch_id)::int AS sent_today,
      max(sent_at) AS last_sent_at
    FROM notification
    WHERE device_id = ${deviceId}::uuid
      AND status = 'SENT'
      AND (sent_at AT TIME ZONE 'Asia/Kolkata')::date
          = (now() AT TIME ZONE 'Asia/Kolkata')::date
  `);
  const row = toRows<{ sent_today: number | string; last_sent_at: unknown }>(result)[0];
  return { sentToday: int(row?.sent_today) ?? 0, lastSentAt: iso(row?.last_sent_at) };
};

export const getLastNotificationAt = async (
  deviceId: string,
  placeId: string,
): Promise<string | null> => {
  const result = await db.execute(sql`
    SELECT max(sent_at) AS last_at
    FROM notification
    WHERE device_id = ${deviceId}::uuid
      AND place_id = ${placeId}::uuid
      AND status IN ('SENT', 'SUPPRESSED')
  `);
  return iso(toRows<{ last_at: unknown }>(result)[0]?.last_at);
};

export type NotificationPlace = {
  placeId: string | null;
  distanceM: number;
  score: number;
};

export const insertNotificationBatch = async (input: {
  deviceId: string;
  batchId: string;
  places: NotificationPlace[];
  status: 'PENDING' | 'SENT' | 'FAILED' | 'SUPPRESSED';
}): Promise<void> => {
  if (input.places.length === 0) return;
  const values = input.places.map(
    (place) => sql`(
      ${input.deviceId}::uuid,
      ${place.placeId ? sql`${place.placeId}::uuid` : sql`NULL::uuid`},
      'DIGEST',
      ${input.batchId}::uuid,
      ${distanceBand(place.distanceM)},
      ${JSON.stringify({ score: Number(place.score.toFixed(4)), distance_m: Math.round(place.distanceM) })}::jsonb,
      ${input.status},
      ${input.status === 'SENT' ? sql`now()` : sql`NULL`}
    )`,
  );

  await db.execute(sql`
    INSERT INTO notification (
      device_id, place_id, kind, batch_id, distance_band, score_terms, status, sent_at
    )
    VALUES ${sql.join(values, sql`, `)}
  `);
};

export const insertSuppressedPlace = async (
  deviceId: string,
  placeId: string,
): Promise<void> => {
  await db.execute(sql`
    INSERT INTO notification (
      device_id, place_id, kind, status, sent_at, score_terms
    )
    VALUES (
      ${deviceId}::uuid,
      ${placeId}::uuid,
      'FEEDBACK',
      'SUPPRESSED',
      now(),
      '{"reason":"not_now"}'::jsonb
    )
  `);
};

export const getRecentlyNotifiedPlaceIds = async (
  deviceId: string,
  days = 7,
): Promise<Set<string>> => {
  const result = await db.execute(sql`
    SELECT DISTINCT place_id
    FROM notification
    WHERE device_id = ${deviceId}::uuid
      AND place_id IS NOT NULL
      AND status IN ('SENT', 'SUPPRESSED')
      AND sent_at > now() - (${days} || ' days')::interval
  `);
  return new Set(toRows<{ place_id: string }>(result).map((row) => row.place_id));
};

export const getPlaceIdBySlug = async (slug: string): Promise<string | null> => {
  const result = await db.execute(sql`
    SELECT id FROM public_place WHERE slug = ${slug} LIMIT 1
  `);
  return toRows<{ id: string }>(result)[0]?.id ?? null;
};

export const getPendingNotifications = async (limit = 20): Promise<
  Array<{
    id: string;
    deviceId: string;
    placeId: string;
    batchId: string | null;
    distanceBand: string | null;
  }>
> => {
  const result = await db.execute(sql`
    SELECT id, device_id, place_id, batch_id, distance_band
    FROM notification
    WHERE status = 'PENDING'
      AND created_at < now() - interval '1 minute'
    ORDER BY created_at ASC
    LIMIT ${Math.min(50, Math.max(1, limit))}
  `);
  return toRows<{
    id: string;
    device_id: string;
    place_id: string;
    batch_id: string | null;
    distance_band: string | null;
  }>(result).map((row) => ({
    id: row.id,
    deviceId: row.device_id,
    placeId: row.place_id,
    batchId: row.batch_id,
    distanceBand: row.distance_band,
  }));
};

export const markNotification = async (
  id: string,
  status: 'SENT' | 'FAILED' | 'SUPPRESSED',
  error?: string,
): Promise<void> => {
  await db.execute(sql`
    UPDATE notification
    SET status = ${status},
        sent_at = ${status === 'SENT' ? sql`now()` : sql`sent_at`},
        error = ${error ?? null}
    WHERE id = ${id}::uuid
  `);
};
