import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { iso, toRows } from './util';

export type LocationSource = 'PWA' | 'TELEGRAM_LIVE';

export type LocationSession = {
  id: string;
  deviceId: string;
  source: LocationSource;
  startedAt: string;
  lastLocationAt: string;
  expiresAt: string;
  status: 'ACTIVE' | 'EXPIRED';
};

type RawLocationSession = {
  id: string;
  device_id: string;
  source: string;
  started_at: Date | string;
  last_location_at: Date | string;
  expires_at: Date | string;
  status: 'ACTIVE' | 'EXPIRED';
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const mapSession = (row: RawLocationSession): LocationSession => ({
  id: row.id,
  deviceId: row.device_id,
  source: row.source === 'TELEGRAM_LIVE' ? 'TELEGRAM_LIVE' : 'PWA',
  startedAt: iso(row.started_at) ?? new Date().toISOString(),
  lastLocationAt: iso(row.last_location_at) ?? new Date().toISOString(),
  expiresAt: iso(row.expires_at) ?? new Date().toISOString(),
  status: row.status,
});

/** Marks foreground/live sessions inactive if no heartbeat arrived in 5 minutes or TTL elapsed. */
export const expireStaleLocationSessions = async (deviceId?: string): Promise<void> => {
  if (deviceId) {
    await db.execute(sql`
      UPDATE location_session
      SET status = 'EXPIRED'
      WHERE device_id = ${deviceId}::uuid
        AND status = 'ACTIVE'
        AND (last_location_at < now() - interval '5 minutes' OR expires_at < now())
    `);
    return;
  }

  await db.execute(sql`
    UPDATE location_session
    SET status = 'EXPIRED'
    WHERE status = 'ACTIVE'
      AND (last_location_at < now() - interval '5 minutes' OR expires_at < now())
  `);
};

export const startLocationSession = async (
  deviceId: string,
  source: LocationSource,
  ttlSeconds = 1800,
): Promise<LocationSession> => {
  const safeTtl = Math.max(60, Math.min(ttlSeconds, 28_800));

  await db.execute(sql`
    UPDATE location_session
    SET status = 'EXPIRED'
    WHERE device_id = ${deviceId}::uuid AND status = 'ACTIVE'
  `);

  const result = await db.execute(sql`
    INSERT INTO location_session (device_id, source, started_at, last_location_at, expires_at, status)
    VALUES (
      ${deviceId}::uuid,
      ${source},
      now(),
      now(),
      now() + make_interval(secs => ${safeTtl}),
      'ACTIVE'
    )
    RETURNING id, device_id, source, started_at, last_location_at, expires_at, status
  `);

  return mapSession(toRows<RawLocationSession>(result)[0]);
};

export const touchLocationSession = async (
  deviceId: string,
  source: LocationSource,
  ttlSeconds = 1800,
  sessionId?: string | null,
): Promise<LocationSession> => {
  await expireStaleLocationSessions(deviceId);
  const safeTtl = Math.max(60, Math.min(ttlSeconds, 28_800));

  if (sessionId && UUID_RE.test(sessionId)) {
    const byId = await db.execute(sql`
      UPDATE location_session
      SET last_location_at = now(),
          expires_at = GREATEST(expires_at, now() + make_interval(secs => ${safeTtl}))
      WHERE id = ${sessionId}::uuid
        AND device_id = ${deviceId}::uuid
        AND status = 'ACTIVE'
      RETURNING id, device_id, source, started_at, last_location_at, expires_at, status
    `);
    const row = toRows<RawLocationSession>(byId)[0];
    if (row) return mapSession(row);
  }

  const existing = await db.execute(sql`
    UPDATE location_session
    SET last_location_at = now(),
        expires_at = GREATEST(expires_at, now() + make_interval(secs => ${safeTtl}))
    WHERE id = (
      SELECT id FROM location_session
      WHERE device_id = ${deviceId}::uuid
        AND source = ${source}
        AND status = 'ACTIVE'
      ORDER BY last_location_at DESC
      LIMIT 1
    )
    RETURNING id, device_id, source, started_at, last_location_at, expires_at, status
  `);
  const existingRow = toRows<RawLocationSession>(existing)[0];
  if (existingRow) return mapSession(existingRow);

  return startLocationSession(deviceId, source, safeTtl);
};

export const stopLocationSession = async (deviceId: string, sessionId?: string | null): Promise<void> => {
  if (sessionId && UUID_RE.test(sessionId)) {
    await db.execute(sql`
      UPDATE location_session
      SET status = 'EXPIRED'
      WHERE id = ${sessionId}::uuid
        AND device_id = ${deviceId}::uuid
        AND status = 'ACTIVE'
    `);
    return;
  }

  await db.execute(sql`
    UPDATE location_session
    SET status = 'EXPIRED'
    WHERE device_id = ${deviceId}::uuid
      AND status = 'ACTIVE'
  `);
};

export const getActiveLocationSession = async (deviceId: string): Promise<LocationSession | null> => {
  await expireStaleLocationSessions(deviceId);
  const result = await db.execute(sql`
    SELECT id, device_id, source, started_at, last_location_at, expires_at, status
    FROM location_session
    WHERE device_id = ${deviceId}::uuid
      AND status = 'ACTIVE'
    ORDER BY last_location_at DESC
    LIMIT 1
  `);
  const row = toRows<RawLocationSession>(result)[0];
  return row ? mapSession(row) : null;
};

/** Marks a Telegram chat connection inactive after HTTP 403/400 block or deactivation errors. */
export const deactivateChatConnection = async (chatId: string): Promise<void> => {
  await db.execute(sql`
    UPDATE telegram_conn
    SET is_active = false, disconnected_at = now()
    WHERE chat_id = ${chatId} AND is_active = true
  `);
};

export const getActiveChatIdForDevice = async (deviceId: string): Promise<string | null> => {
  const result = await db.execute(sql`
    SELECT chat_id
    FROM telegram_conn
    WHERE device_id = ${deviceId}::uuid
      AND is_active = true
    ORDER BY linked_at DESC NULLS LAST
    LIMIT 1
  `);
  const row = toRows<{ chat_id: string }>(result)[0];
  return row?.chat_id ?? null;
};
