import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { encodeGeohash } from '@/lib/geo';
import type { Language } from '@/lib/taxonomy';
import { toRows } from './util';

export const ensureDeviceRow = async (deviceId: string, language: Language = 'ta'): Promise<void> => {
  await db.execute(sql`
    INSERT INTO device (id, language, last_seen_at)
    VALUES (${deviceId}::uuid, ${language}, now())
    ON CONFLICT (id) DO UPDATE SET last_seen_at = now()
  `);
};

export const setDeviceLanguage = async (deviceId: string, language: Language): Promise<void> => {
  await db.execute(sql`
    UPDATE device SET language = ${language}, last_seen_at = now()
    WHERE id = ${deviceId}::uuid
  `);
};

export const getDeviceRow = async (
  deviceId: string,
): Promise<{ id: string; language: Language; homeGeohash5: string | null } | null> => {
  const result = await db.execute(sql`
    SELECT id, language, home_geohash5
    FROM device
    WHERE id = ${deviceId}::uuid
    LIMIT 1
  `);
  const row = toRows<{ id: string; language: Language; home_geohash5: string | null }>(result)[0];
  return row
    ? { id: row.id, language: row.language, homeGeohash5: row.home_geohash5 }
    : null;
};

/**
 * Records a coarse 5-char geohash (~5 km cell) on the device's first location update
 * if none has been recorded yet, used strictly for the 15 km home anti-spam gate.
 */
export const ensureHomeGeohash = async (
  deviceId: string,
  lat: number,
  lon: number,
): Promise<string> => {
  const hash5 = encodeGeohash(lat, lon, 5);
  const result = await db.execute(sql`
    UPDATE device
    SET home_geohash5 = COALESCE(home_geohash5, ${hash5}), last_seen_at = now()
    WHERE id = ${deviceId}::uuid
    RETURNING home_geohash5
  `);
  const row = toRows<{ home_geohash5: string | null }>(result)[0];
  return row?.home_geohash5 ?? hash5;
};
