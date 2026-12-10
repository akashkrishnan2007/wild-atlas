import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { zonedParts } from '@/lib/dates';
import type { Facet, Language } from '@/lib/taxonomy';
import type { AlertVideoPreference, PlanTier, PreferenceDto } from '@/lib/types';
import { ensureDeviceRow, setDeviceLanguage } from './devices';
import { hhmm, int, iso, stringArray, toRows } from './util';
import { ensureAlertsSchema, isMissingSchemaError } from './alerts-schema';
import { getActiveChatIdForDevice } from './location';
import { evaluateAndSendTelegramDigest } from '@/lib/telegram/notify';
import { getNearbyCandidates } from './telegram';

export type PreferenceRow = {
  device_id: string;
  radius_m: number;
  facets: string[] | null;
  language: Language;
  quiet_start: string | null;
  quiet_end: string | null;
  timezone: string;
  notifications_enabled: boolean;
  digest_mode: boolean;
  paused_until: Date | string | null;
  last_digest_at: Date | string | null;
  last_digest_geohash5: string | null;
  last_search_geohash5: string | null;
  last_search_at: Date | string | null;
  notify_on_arrival: boolean;
  notify_on_search: boolean;
  safety_alerts_enabled: boolean;
  safety_radius_m: number;
  safety_video_language: AlertVideoPreference;
  plan_tier: PlanTier;
  updated_at: Date | string;
};

export type ActiveConnection = {
  id: string;
  chatId: string;
  linkedAt: string | null;
};

const DEFAULT_RADIUS = 5_000;
const DAILY_LIMIT = 3;

export const getActiveConnection = async (deviceId: string): Promise<ActiveConnection | null> => {
  const result = await db.execute(sql`
    SELECT id, chat_id, linked_at
    FROM telegram_conn
    WHERE device_id = ${deviceId}::uuid AND is_active = true
    ORDER BY linked_at DESC NULLS LAST
    LIMIT 1
  `);
  const row = toRows<{ id: string; chat_id: string; linked_at: unknown }>(result)[0];
  if (!row) return null;
  return { id: row.id, chatId: row.chat_id, linkedAt: iso(row.linked_at) };
};

export const ensurePreference = async (
  deviceId: string,
  language: Language = 'ta',
): Promise<void> => {
  await ensureDeviceRow(deviceId, language);
  await db.execute(sql`
    INSERT INTO preference (
      device_id, radius_m, facets, language, timezone,
      notifications_enabled, digest_mode
    )
    VALUES (
      ${deviceId}::uuid, ${DEFAULT_RADIUS}, '{}'::text[], ${language},
      'Asia/Kolkata', false, true
    )
    ON CONFLICT (device_id) DO NOTHING
  `);
};

const getPreferenceRow = async (deviceId: string): Promise<PreferenceRow | null> => {
  await ensureAlertsSchema();
  try {
    const result = await db.execute(sql`
      SELECT
        p.device_id, p.radius_m, p.facets, p.language,
        p.quiet_start, p.quiet_end, p.timezone,
        p.notifications_enabled, p.digest_mode, p.paused_until,
        p.last_digest_at, p.last_digest_geohash5,
        p.last_search_geohash5, p.last_search_at,
        p.notify_on_arrival, p.notify_on_search,
        p.safety_alerts_enabled, p.safety_radius_m, p.safety_video_language,
        COALESCE(d.plan_tier, 'FREE') AS plan_tier,
        p.updated_at
      FROM preference p
      LEFT JOIN device d ON d.id = p.device_id
      WHERE p.device_id = ${deviceId}::uuid
      LIMIT 1
    `);
    return toRows<PreferenceRow>(result)[0] ?? null;
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
    const legacyResult = await db.execute(sql`
      SELECT
        p.device_id, p.radius_m, p.facets, p.language,
        p.quiet_start, p.quiet_end, p.timezone,
        p.notifications_enabled, p.digest_mode, p.paused_until,
        p.last_digest_at, p.last_digest_geohash5,
        p.last_search_geohash5, p.last_search_at,
        p.notify_on_arrival, p.notify_on_search,
        p.updated_at
      FROM preference p
      WHERE p.device_id = ${deviceId}::uuid
      LIMIT 1
    `);
    const row = toRows<Omit<PreferenceRow, 'safety_alerts_enabled' | 'safety_radius_m' | 'safety_video_language' | 'plan_tier'>>(legacyResult)[0];
    if (!row) return null;
    return {
      ...row,
      safety_alerts_enabled: true,
      safety_radius_m: 15_000,
      safety_video_language: 'auto',
      plan_tier: 'FREE',
    };
  }
};

const nextIstMidnight = (now: Date): string => {
  const parts = zonedParts(now, 'Asia/Kolkata');
  const utcMidnight = Date.UTC(parts.year, parts.month - 1, parts.day + 1, 0, 0, 0);
  return new Date(utcMidnight - 5.5 * 60 * 60 * 1000).toISOString();
};

export const getPreferences = async (deviceId: string): Promise<PreferenceDto> => {
  await ensurePreference(deviceId);

  const [preference, connection, budgetResult] = await Promise.all([
    getPreferenceRow(deviceId),
    getActiveConnection(deviceId),
    db.execute(sql`
      SELECT
        count(DISTINCT batch_id)::int AS sent_today,
        max(sent_at) AS last_sent_at
      FROM notification
      WHERE device_id = ${deviceId}::uuid
        AND status = 'SENT'
        AND (sent_at AT TIME ZONE 'Asia/Kolkata')::date
            = (now() AT TIME ZONE 'Asia/Kolkata')::date
    `),
  ]);

  if (!preference) {
    throw new Error('Preference row could not be created');
  }

  const budgetRow = toRows<{ sent_today: number | string; last_sent_at: unknown }>(budgetResult)[0];
  const sentToday = int(budgetRow?.sent_today) ?? 0;
  const lastSentAt = iso(budgetRow?.last_sent_at);
  const now = Date.now();

  let nextEligibleAt: string | null = null;
  if (sentToday >= DAILY_LIMIT) {
    nextEligibleAt = nextIstMidnight(new Date(now));
  } else if (lastSentAt) {
    const last = Date.parse(lastSentAt);
    if (Number.isFinite(last) && now - last < 30 * 60_000) {
      nextEligibleAt = new Date(last + 30 * 60_000).toISOString();
    }
  }
  const pausedUntil = iso(preference.paused_until);
  if (pausedUntil && Date.parse(pausedUntil) > now) {
    nextEligibleAt = pausedUntil;
  }

  return {
    radiusM: int(preference.radius_m) ?? DEFAULT_RADIUS,
    facets: stringArray<Facet>(preference.facets),
    language: preference.language,
    quietStart: hhmm(preference.quiet_start),
    quietEnd: hhmm(preference.quiet_end),
    timezone: preference.timezone,
    notificationsEnabled: Boolean(preference.notifications_enabled),
    digestMode: Boolean(preference.digest_mode),
    pausedUntil,
    telegram: {
      linked: Boolean(connection),
      linkedAt: connection?.linkedAt ?? null,
    },
    budget: {
      sentToday,
      dailyLimit: DAILY_LIMIT,
      nextEligibleAt,
    },
    notifyOnArrival: Boolean(preference.notify_on_arrival ?? true),
    notifyOnSearch: Boolean(preference.notify_on_search ?? true),
    safetyAlertsEnabled: Boolean(preference.safety_alerts_enabled ?? true),
    safetyRadiusM: int(preference.safety_radius_m) ?? 15_000,
    safetyVideoLanguage: preference.safety_video_language ?? 'auto',
    planTier: preference.plan_tier === 'PRO' ? 'PRO' : 'FREE',
    updatedAt: iso(preference.updated_at) ?? new Date().toISOString(),
  };
};

export type PreferencePatch = {
  radiusM?: 5000 | 10000 | 15000 | 25000;
  facets?: Facet[];
  language?: Language;
  quietStart?: string | null;
  quietEnd?: string | null;
  notificationsEnabled?: boolean;
  digestMode?: boolean;
  pausedUntil?: string | null;
  notifyOnArrival?: boolean;
  notifyOnSearch?: boolean;
  safetyAlertsEnabled?: boolean;
  safetyRadiusM?: 5000 | 10000 | 15000 | 25000;
  safetyVideoLanguage?: AlertVideoPreference;
};

export type PreferencePatchResult =
  | { status: 'ok'; preferences: PreferenceDto }
  | { status: 'telegram_not_linked' };

export const updatePreferences = async (
  deviceId: string,
  patch: PreferencePatch,
): Promise<PreferencePatchResult> => {
  if (patch.notificationsEnabled === true) {
    const connection = await getActiveConnection(deviceId);
    if (!connection) return { status: 'telegram_not_linked' };
  }

  // Get current preferences to detect radius change
  const currentPrefs = await getPreferences(deviceId);
  const oldRadius = currentPrefs.radiusM;
  const newRadius = patch.radiusM ?? oldRadius;
  const radiusIncreased = patch.radiusM !== undefined && patch.radiusM > oldRadius;

  await ensurePreference(deviceId, patch.language);

  const assignments: SQL[] = [];
  if (patch.radiusM !== undefined) assignments.push(sql`radius_m = ${patch.radiusM}`);
  if (patch.facets !== undefined) assignments.push(sql`facets = ${patch.facets}::text[]`);
  if (patch.language !== undefined) assignments.push(sql`language = ${patch.language}`);
  if (patch.quietStart !== undefined) {
    assignments.push(
      patch.quietStart === null
        ? sql`quiet_start = NULL`
        : sql`quiet_start = ${patch.quietStart}::time`,
    );
  }
  if (patch.quietEnd !== undefined) {
    assignments.push(
      patch.quietEnd === null ? sql`quiet_end = NULL` : sql`quiet_end = ${patch.quietEnd}::time`,
    );
  }
  if (patch.notificationsEnabled !== undefined) {
    assignments.push(sql`notifications_enabled = ${patch.notificationsEnabled}`);
  }
  if (patch.digestMode !== undefined) assignments.push(sql`digest_mode = ${patch.digestMode}`);
  if (patch.pausedUntil !== undefined) {
    assignments.push(
      patch.pausedUntil === null
        ? sql`paused_until = NULL`
        : sql`paused_until = ${patch.pausedUntil}::timestamptz`,
    );
  }
  if (patch.notifyOnArrival !== undefined) {
    assignments.push(sql`notify_on_arrival = ${patch.notifyOnArrival}`);
  }
  if (patch.notifyOnSearch !== undefined) {
    assignments.push(sql`notify_on_search = ${patch.notifyOnSearch}`);
  }
  if (patch.safetyAlertsEnabled !== undefined) {
    assignments.push(sql`safety_alerts_enabled = ${patch.safetyAlertsEnabled}`);
  }
  if (patch.safetyRadiusM !== undefined) {
    assignments.push(sql`safety_radius_m = ${patch.safetyRadiusM}`);
  }
  if (patch.safetyVideoLanguage !== undefined) {
    assignments.push(sql`safety_video_language = ${patch.safetyVideoLanguage}`);
  }

  if (assignments.length > 0) {
    assignments.push(sql`updated_at = now()`);
    await db.execute(sql`
      UPDATE preference
      SET ${sql.join(assignments, sql`, `)}
      WHERE device_id = ${deviceId}::uuid
    `);
  }

  if (patch.language) await setDeviceLanguage(deviceId, patch.language);

  const updatedPrefs = await getPreferences(deviceId);

  // Radius expand notification: if radius increased and Telegram linked with notifications enabled
  if (radiusIncreased && updatedPrefs.telegram.linked && updatedPrefs.notificationsEnabled) {
    const chatId = await getActiveChatIdForDevice(deviceId);
    if (chatId) {
      // Get user's last known location from device (we'd need to store this)
      // For now, we'll skip the location-based trigger since we don't have live location here
      // The notification will be sent on next location update
      // TODO: Store last known location in preferences or device table
    }
  }

  return { status: 'ok', preferences: updatedPrefs };
};

export const getPreferenceForTelegram = async (
  deviceId: string,
): Promise<PreferenceRow | null> => getPreferenceRow(deviceId);

export const setNotificationsEnabled = async (
  deviceId: string,
  enabled: boolean,
): Promise<void> => {
  await db.execute(sql`
    UPDATE preference
    SET notifications_enabled = ${enabled}, updated_at = now()
    WHERE device_id = ${deviceId}::uuid
  `);
};

export const recordDigest = async (
  deviceId: string,
  geohash5: string | null,
): Promise<void> => {
  await db.execute(sql`
    UPDATE preference
    SET last_digest_at = now(),
        last_digest_geohash5 = ${geohash5},
        updated_at = now()
    WHERE device_id = ${deviceId}::uuid
  `);
};

/**
 * Stores the last search point as a high-precision geohash cell so /radius can
 * re-run it. Only used for retries; the timestamp expires it after 24 hours.
 */
export const recordSearchCell = async (
  deviceId: string,
  geohash5: string,
): Promise<void> => {
  await db.execute(sql`
    UPDATE preference
    SET last_search_geohash5 = ${geohash5},
        last_search_at = now()
    WHERE device_id = ${deviceId}::uuid
  `);
};
