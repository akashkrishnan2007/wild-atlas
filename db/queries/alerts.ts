import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { encodeGeohash, haversineMeters } from '@/lib/geo';
import type { Language } from '@/lib/taxonomy';
import type {
  AlertCategory,
  AlertScope,
  AlertSeverity,
  AlertSourceHealthDto,
  AlertSourceKind,
  AlertVideoDto,
  AlertVideoLanguage,
  AlertVideoPreference,
  PlanTier,
  SafetyAlertDto,
} from '@/lib/alerts/types';
import { int, iso, num, toRows } from './util';
import { ensureAlertsSchema, isMissingSchemaError } from './alerts-schema';

export type AlertWriteInput = {
  externalKey: string;
  sourceKey: string;
  sourceKind: AlertSourceKind;
  sourceName: string;
  sourceUrl: string | null;
  headlineEn: string;
  headlineTa: string;
  bodyEn: string;
  bodyTa: string;
  severity: AlertSeverity;
  category: AlertCategory;
  scope: AlertScope;
  lat: number;
  lon: number;
  areaLabel: string | null;
  geohash5: string;
  radiusM: number;
  startsAt: string;
  endsAt: string;
  verified: boolean;
  raw?: Record<string, unknown>;
};

export type GazetteerEntry = {
  kind: 'town' | 'place';
  slug: string;
  nameEn: string;
  nameTa: string;
  lat: number;
  lon: number;
};

type AlertRow = {
  id: string;
  external_key: string;
  source_key: string;
  source_kind: AlertSourceKind;
  source_name: string;
  source_url: string | null;
  headline_en: string;
  headline_ta: string;
  body_en: string;
  body_ta: string;
  severity: AlertSeverity;
  category: AlertCategory;
  scope: AlertScope;
  lat: number | string;
  lon: number | string;
  area_label: string | null;
  geohash5: string;
  radius_m: number | string;
  starts_at: unknown;
  ends_at: unknown;
  verified: boolean;
};

const severityRank: Record<AlertSeverity, number> = { RED: 0, AMBER: 1, GREEN: 2 };

const mapAlert = (row: AlertRow, distanceM: number | null): SafetyAlertDto => {
  const startsAt = iso(row.starts_at) ?? new Date().toISOString();
  return {
    id: row.id,
    severity: row.severity,
    category: row.category,
    scope: row.scope,
    headline: { en: row.headline_en, ta: row.headline_ta },
    body: { en: row.body_en, ta: row.body_ta },
    areaLabel: row.area_label,
    lat: num(row.lat) ?? 0,
    lon: num(row.lon) ?? 0,
    distanceM,
    radiusM: int(row.radius_m) ?? 15_000,
    sourceKind: row.source_kind,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    verified: Boolean(row.verified),
    startsAt,
    endsAt: iso(row.ends_at) ?? startsAt,
    ageMinutes: Math.max(0, Math.round((Date.now() - Date.parse(startsAt)) / 60_000)),
    video: null,
  };
};

export const upsertSafetyAlert = async (
  input: AlertWriteInput,
): Promise<{ id: string; inserted: boolean } | null> => {
  await ensureAlertsSchema();
  const geohash5 = input.geohash5 || encodeGeohash(input.lat, input.lon, 5);
  const result = await db.execute(sql`
    INSERT INTO safety_alert (
      external_key, source_key, source_kind, source_name, source_url,
      headline_en, headline_ta, body_en, body_ta,
      severity, category, scope, lat, lon, area_label, geohash5, radius_m,
      starts_at, ends_at, verified, raw
    )
    VALUES (
      ${input.externalKey},
      ${input.sourceKey},
      ${input.sourceKind},
      ${input.sourceName},
      ${input.sourceUrl},
      ${input.headlineEn},
      ${input.headlineTa},
      ${input.bodyEn},
      ${input.bodyTa},
      ${input.severity},
      ${input.category},
      ${input.scope},
      ${input.lat},
      ${input.lon},
      ${input.areaLabel},
      ${geohash5},
      ${input.radiusM},
      ${input.startsAt}::timestamptz,
      ${input.endsAt}::timestamptz,
      ${input.verified},
      ${JSON.stringify(input.raw ?? {})}::jsonb
    )
    ON CONFLICT (external_key) DO UPDATE SET
      source_kind = EXCLUDED.source_kind,
      source_name = EXCLUDED.source_name,
      source_url = EXCLUDED.source_url,
      headline_en = EXCLUDED.headline_en,
      headline_ta = EXCLUDED.headline_ta,
      body_en = EXCLUDED.body_en,
      body_ta = EXCLUDED.body_ta,
      severity = CASE
        WHEN safety_alert.severity = 'RED' THEN 'RED'
        ELSE EXCLUDED.severity
      END,
      category = EXCLUDED.category,
      scope = EXCLUDED.scope,
      lat = EXCLUDED.lat,
      lon = EXCLUDED.lon,
      area_label = EXCLUDED.area_label,
      geohash5 = EXCLUDED.geohash5,
      radius_m = EXCLUDED.radius_m,
      ends_at = GREATEST(safety_alert.ends_at, EXCLUDED.ends_at),
      verified = safety_alert.verified OR EXCLUDED.verified,
      raw = EXCLUDED.raw,
      updated_at = now()
    RETURNING id, (created_at = updated_at) AS inserted
  `);
  const row = toRows<{ id: string; inserted: boolean }>(result)[0];
  return row ? { id: row.id, inserted: Boolean(row.inserted) } : null;
};

export const getActiveAlertsNear = async (options: {
  lat: number | null;
  lon: number | null;
  radiusM?: number;
  limit?: number;
}): Promise<SafetyAlertDto[]> => {
  await ensureAlertsSchema();
  let rows: AlertRow[];
  try {
    const result = await db.execute(sql`
      SELECT
        id, external_key, source_key, source_kind, source_name, source_url,
        headline_en, headline_ta, body_en, body_ta,
        severity, category, scope, lat, lon, area_label, geohash5, radius_m,
        starts_at, ends_at, verified
      FROM safety_alert
      WHERE ends_at > now()
        AND starts_at <= now()
      ORDER BY
        CASE severity WHEN 'RED' THEN 0 WHEN 'AMBER' THEN 1 ELSE 2 END,
        starts_at DESC
      LIMIT 200
    `);
    rows = toRows<AlertRow>(result);
  } catch (error) {
    if (isMissingSchemaError(error)) return [];
    throw error;
  }
  const limit = Math.min(60, Math.max(1, options.limit ?? 30));

  if (options.lat === null || options.lon === null) {
    return rows.slice(0, limit).map((row) => mapAlert(row, null));
  }

  const origin = { lat: options.lat, lon: options.lon };
  const userRadiusM = options.radiusM ?? 15_000;
  const matched = rows
    .map((row) => {
      const alert = mapAlert(row, null);
      const distanceM = Math.round(haversineMeters(origin, { lat: alert.lat, lon: alert.lon }));
      return { alert, distanceM };
    })
    .filter(
      ({ alert, distanceM }) =>
        // Special-case for type narrowing: the values are always numeric here.
        distanceM <= Math.max(userRadiusM, alert.radiusM),
    )
    .sort((a, b) => {
      const severityDiff = severityRank[a.alert.severity] - severityRank[b.alert.severity];
      if (severityDiff !== 0) return severityDiff;
      return a.distanceM - b.distanceM;
    })
    .slice(0, limit);

  return matched.map(({ alert, distanceM }) => ({ ...alert, distanceM }));
};

export const getAlertById = async (id: string): Promise<SafetyAlertDto | null> => {
  await ensureAlertsSchema();
  try {
    const result = await db.execute(sql`
      SELECT
        id, external_key, source_key, source_kind, source_name, source_url,
        headline_en, headline_ta, body_en, body_ta,
        severity, category, scope, lat, lon, area_label, geohash5, radius_m,
        starts_at, ends_at, verified
      FROM safety_alert
      WHERE id = ${id}::uuid
      LIMIT 1
    `);
    const row = toRows<AlertRow>(result)[0];
    return row ? mapAlert(row, null) : null;
  } catch (error) {
    if (isMissingSchemaError(error)) return null;
    throw error;
  }
};

export const getAlertSourceHealth = async (): Promise<AlertSourceHealthDto[]> => {
  await ensureAlertsSchema();
  try {
    const result = await db.execute(sql`
      SELECT key, kind, name, url, enabled, last_checked_at, last_status, last_error
      FROM alert_source
      ORDER BY
        CASE kind WHEN 'OFFICIAL' THEN 0 WHEN 'WEATHER' THEN 1 WHEN 'NEWS' THEN 2 ELSE 3 END,
        name ASC
    `);
    return toRows<{
      key: string;
      kind: AlertSourceKind;
      name: string;
      url: string | null;
      enabled: boolean;
      last_checked_at: unknown;
      last_status: string | null;
      last_error: string | null;
    }>(result).map((row) => ({
      key: row.key,
      kind: row.kind,
      name: row.name,
      url: row.url,
      enabled: Boolean(row.enabled),
      lastCheckedAt: iso(row.last_checked_at),
      lastStatus: row.last_status,
      lastError: row.last_error,
    }));
  } catch {
    // A deployment that has not run migration 0008 should still render the app.
    return [];
  }
};

export const markAlertSource = async (input: {
  key: string;
  kind: AlertSourceKind;
  name: string;
  url: string | null;
  status: 'OK' | 'FAILED' | 'SKIPPED';
  error?: string;
  checkedAt?: string;
}): Promise<void> => {
  try {
    await db.execute(sql`
      INSERT INTO alert_source (key, kind, name, url, last_checked_at, last_status, last_error, updated_at)
      VALUES (
        ${input.key}, ${input.kind}, ${input.name}, ${input.url},
        ${input.checkedAt ?? new Date().toISOString()}::timestamptz,
        ${input.status}, ${input.error ?? null}, now()
      )
      ON CONFLICT (key) DO UPDATE SET
        kind = EXCLUDED.kind,
        name = EXCLUDED.name,
        url = EXCLUDED.url,
        last_checked_at = EXCLUDED.last_checked_at,
        last_status = EXCLUDED.last_status,
        last_error = EXCLUDED.last_error,
        updated_at = now()
    `);
  } catch {
    // Source health is diagnostic; never break ingestion because of it.
  }
};

export const getSourceLastChecked = async (key: string): Promise<string | null> => {
  try {
    const result = await db.execute(sql`
      SELECT last_checked_at FROM alert_source WHERE key = ${key} LIMIT 1
    `);
    return iso(toRows<{ last_checked_at: unknown }>(result)[0]?.last_checked_at);
  } catch {
    return null;
  }
};

export const getDeliveredAlertIds = async (
  deviceId: string,
  hours = 24,
): Promise<Set<string>> => {
  const result = await db.execute(sql`
    SELECT alert_id
    FROM alert_delivery
    WHERE device_id = ${deviceId}::uuid
      AND channel = 'TELEGRAM'
      AND status = 'SENT'
      AND sent_at > now() - ${hours} * interval '1 hour'
  `);
  return new Set(toRows<{ alert_id: string }>(result).map((row) => row.alert_id));
};

export const countAmberDeliveriesToday = async (deviceId: string): Promise<number> => {
  const result = await db.execute(sql`
    SELECT count(*)::int AS count
    FROM alert_delivery d
    JOIN safety_alert a ON a.id = d.alert_id
    WHERE d.device_id = ${deviceId}::uuid
      AND d.channel = 'TELEGRAM'
      AND d.status = 'SENT'
      AND a.severity = 'AMBER'
      AND (d.sent_at AT TIME ZONE 'Asia/Kolkata')::date
          = (now() AT TIME ZONE 'Asia/Kolkata')::date
  `);
  return int(toRows<{ count: number | string }>(result)[0]?.count) ?? 0;
};

export const recordAlertDelivery = async (input: {
  alertId: string;
  deviceId: string;
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  error?: string;
}): Promise<void> => {
  await db.execute(sql`
    INSERT INTO alert_delivery (alert_id, device_id, channel, status, error, sent_at)
    VALUES (${input.alertId}::uuid, ${input.deviceId}::uuid, 'TELEGRAM', ${input.status}, ${input.error ?? null}, now())
    ON CONFLICT (alert_id, device_id, channel) DO UPDATE SET
      status = EXCLUDED.status,
      error = EXCLUDED.error,
      sent_at = now()
  `);
};

export const getAlertVideo = async (
  alertId: string,
  language: AlertVideoLanguage,
): Promise<AlertVideoDto | null> => {
  await ensureAlertsSchema();
  try {
    const result = await db.execute(sql`
      SELECT language, platform, kind, url, title, channel_title, thumbnail_url
      FROM alert_video
      WHERE alert_id = ${alertId}::uuid
        AND language = ${language}
        AND expires_at > now()
      LIMIT 1
    `);
    const row = toRows<{
      language: AlertVideoLanguage;
      platform: 'YOUTUBE';
      kind: 'VIDEO' | 'SEARCH';
      url: string;
      title: string;
      channel_title: string | null;
      thumbnail_url: string | null;
    }>(result)[0];
    if (!row) return null;
    return {
      language: row.language,
      platform: row.platform,
      kind: row.kind,
      url: row.url,
      title: row.title,
      channelTitle: row.channel_title,
      thumbnailUrl: row.thumbnail_url,
    };
  } catch (error) {
    if (isMissingSchemaError(error)) return null;
    throw error;
  }
};

export const upsertAlertVideo = async (input: {
  alertId: string;
  video: AlertVideoDto;
  expiresAt: string;
}): Promise<void> => {
  await ensureAlertsSchema();
  try {
    await db.execute(sql`
      INSERT INTO alert_video (
        alert_id, language, platform, kind, url, title, channel_title, thumbnail_url, fetched_at, expires_at
      )
      VALUES (
        ${input.alertId}::uuid,
        ${input.video.language},
        ${input.video.platform},
        ${input.video.kind},
        ${input.video.url},
        ${input.video.title},
        ${input.video.channelTitle},
        ${input.video.thumbnailUrl},
        now(),
        ${input.expiresAt}::timestamptz
      )
      ON CONFLICT (alert_id, language) DO UPDATE SET
        platform = EXCLUDED.platform,
        kind = EXCLUDED.kind,
        url = EXCLUDED.url,
        title = EXCLUDED.title,
        channel_title = EXCLUDED.channel_title,
        thumbnail_url = EXCLUDED.thumbnail_url,
        fetched_at = now(),
        expires_at = EXCLUDED.expires_at
    `);
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
  }
};

export const getAlertGazetteer = async (): Promise<GazetteerEntry[]> => {
  const result = await db.execute(sql`
    SELECT 'town'::text AS kind, slug, name_en, name_ta,
           ST_Y(location::geometry) AS lat,
           ST_X(location::geometry) AS lon
    FROM town
    UNION ALL
    SELECT 'place'::text AS kind, slug, name_en, name_ta,
           ST_Y(access_point::geometry) AS lat,
           ST_X(access_point::geometry) AS lon
    FROM place
    LIMIT 600
  `);
  return toRows<{
    kind: 'town' | 'place';
    slug: string;
    name_en: string;
    name_ta: string;
    lat: number | string;
    lon: number | string;
  }>(result)
    .map((row) => ({
      kind: row.kind,
      slug: row.slug,
      nameEn: row.name_en,
      nameTa: row.name_ta,
      lat: num(row.lat) ?? Number.NaN,
      lon: num(row.lon) ?? Number.NaN,
    }))
    .filter((row) => Number.isFinite(row.lat) && Number.isFinite(row.lon));
};

export type SafetySettings = {
  enabled: boolean;
  radiusM: number;
  videoLanguage: AlertVideoPreference;
  planTier: PlanTier;
};

export const getSafetySettings = async (deviceId: string | null): Promise<SafetySettings> => {
  await ensureAlertsSchema();
  const fallback: SafetySettings = {
    enabled: true,
    radiusM: 15_000,
    videoLanguage: 'auto',
    planTier: 'FREE',
  };
  if (!deviceId) return fallback;

  try {
    const result = await db.execute(sql`
      SELECT
        COALESCE(p.safety_alerts_enabled, true) AS safety_alerts_enabled,
        COALESCE(p.safety_radius_m, 15000) AS safety_radius_m,
        COALESCE(p.safety_video_language, 'auto') AS safety_video_language,
        COALESCE(d.plan_tier, 'FREE') AS plan_tier
      FROM device d
      LEFT JOIN preference p ON p.device_id = d.id
      WHERE d.id = ${deviceId}::uuid
      LIMIT 1
    `);
    const row = toRows<{
      safety_alerts_enabled: boolean;
      safety_radius_m: number | string;
      safety_video_language: AlertVideoPreference;
      plan_tier: PlanTier;
    }>(result)[0];
    if (!row) return fallback;
    return {
      enabled: Boolean(row.safety_alerts_enabled),
      radiusM: int(row.safety_radius_m) ?? fallback.radiusM,
      videoLanguage: row.safety_video_language ?? 'auto',
      planTier: row.plan_tier === 'PRO' ? 'PRO' : 'FREE',
    };
  } catch {
    return fallback;
  }
};

export type AlertRecipient = {
  deviceId: string;
  chatId: string;
  language: Language;
  homeGeohash5: string;
  planTier: PlanTier;
  safetyRadiusM: number;
  videoLanguage: AlertVideoPreference;
};

/** Linked Telegram devices with a coarse home cell. No live coordinates. */
export const getAlertRecipients = async (limit = 500): Promise<AlertRecipient[]> => {
  await ensureAlertsSchema();
  try {
    const result = await db.execute(sql`
      SELECT
        d.id AS device_id,
        c.chat_id,
        d.language,
        d.home_geohash5,
        COALESCE(d.plan_tier, 'FREE') AS plan_tier,
        COALESCE(p.safety_radius_m, 15000) AS safety_radius_m,
        COALESCE(p.safety_video_language, 'auto') AS safety_video_language
      FROM device d
      JOIN telegram_conn c ON c.device_id = d.id AND c.is_active = true
      LEFT JOIN preference p ON p.device_id = d.id
      WHERE d.home_geohash5 IS NOT NULL
        AND COALESCE(p.safety_alerts_enabled, true) = true
      ORDER BY d.last_seen_at DESC NULLS LAST
      LIMIT ${Math.min(2_000, Math.max(1, limit))}
    `);
    return toRows<{
      device_id: string;
      chat_id: string;
      language: Language;
      home_geohash5: string;
      plan_tier: PlanTier;
      safety_radius_m: number | string;
      safety_video_language: AlertVideoPreference;
    }>(result).map((row) => ({
      deviceId: row.device_id,
      chatId: row.chat_id,
      language: row.language === 'en' ? 'en' : 'ta',
      homeGeohash5: row.home_geohash5,
      planTier: row.plan_tier === 'PRO' ? 'PRO' : 'FREE',
      safetyRadiusM: int(row.safety_radius_m) ?? 15_000,
      videoLanguage: row.safety_video_language ?? 'auto',
    }));
  } catch (error) {
    if (isMissingSchemaError(error)) return [];
    throw error;
  }
};

export const setPlanTier = async (deviceId: string, tier: PlanTier): Promise<void> => {
  await ensureAlertsSchema();
  await db.execute(sql`
    UPDATE device
    SET plan_tier = ${tier}, plan_updated_at = now(), last_seen_at = now()
    WHERE id = ${deviceId}::uuid
  `);
};

export const expireOldAlerts = async (): Promise<number> => {
  await ensureAlertsSchema();
  try {
    const result = await db.execute(sql`
      DELETE FROM safety_alert
      WHERE ends_at < now() - interval '30 days'
      RETURNING id
    `);
    return toRows<{ id: string }>(result).length;
  } catch (error) {
    if (isMissingSchemaError(error)) return 0;
    throw error;
  }
};
