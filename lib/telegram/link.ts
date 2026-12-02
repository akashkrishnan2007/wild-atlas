import { createHash, randomBytes, randomInt } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { env } from '@/lib/env';
import { ensureDeviceRow } from '@/db/queries/devices';
import { toRows } from '@/db/queries/util';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TTL_SECONDS = 300;
const MAX_ATTEMPTS = 3;

export const hashToken = (token: string): string =>
  createHash('sha256').update(token, 'utf8').digest('hex');

export const generateToken = (): string => randomBytes(32).toString('hex');

export const generateCode = (): string => {
  let code = '';
  for (let i = 0; i < 4; i += 1) code += ALPHABET[randomInt(0, ALPHABET.length)];
  return code;
};

export type CreatedLink = {
  token: string;
  code: string;
  deepLink: string;
  expiresIn: number;
  expiresAt: string;
  botUsername: string;
};

export const createLinkToken = async (deviceId: string): Promise<CreatedLink> => {
  await ensureDeviceRow(deviceId);
  await db.execute(sql`
    UPDATE link_token
    SET invalidated_at = now()
    WHERE device_id = ${deviceId}::uuid
      AND used_at IS NULL
      AND invalidated_at IS NULL
  `);

  const token = generateToken();
  const code = generateCode();
  const result = await db.execute(sql`
    INSERT INTO link_token (device_id, token_hash, code, expires_at, attempts)
    VALUES (
      ${deviceId}::uuid,
      ${hashToken(token)},
      ${code},
      now() + interval '5 minutes',
      0
    )
    RETURNING expires_at
  `);
  const row = toRows<{ expires_at: Date | string }>(result)[0];
  const expiresAt = row
    ? row.expires_at instanceof Date
      ? row.expires_at.toISOString()
      : new Date(row.expires_at).toISOString()
    : new Date(Date.now() + TTL_SECONDS * 1000).toISOString();

  return {
    token,
    code,
    deepLink: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${token}`,
    expiresIn: TTL_SECONDS,
    expiresAt,
    botUsername: env.TELEGRAM_BOT_USERNAME,
  };
};

export type LinkStatus = 'PENDING' | 'LINKED' | 'EXPIRED' | 'INVALID';

export type LinkStatusResult = {
  status: LinkStatus;
  expiresAt: string | null;
  linkedAt: string | null;
  botUsername: string;
};

export const getLinkStatus = async (
  deviceId: string,
  token: string,
): Promise<LinkStatusResult> => {
  const tokenHash = hashToken(token);
  const [tokenResult, connectionResult] = await Promise.all([
    db.execute(sql`
      SELECT expires_at, used_at, invalidated_at
      FROM link_token
      WHERE device_id = ${deviceId}::uuid
        AND token_hash = ${tokenHash}
      ORDER BY created_at DESC
      LIMIT 1
    `),
    db.execute(sql`
      SELECT linked_at
      FROM telegram_conn
      WHERE device_id = ${deviceId}::uuid AND is_active = true
      ORDER BY linked_at DESC NULLS LAST
      LIMIT 1
    `),
  ]);

  const row = toRows<{
    expires_at: Date | string;
    used_at: Date | string | null;
    invalidated_at: Date | string | null;
  }>(tokenResult)[0];
  const connection = toRows<{ linked_at: Date | string | null }>(connectionResult)[0];
  const linkedAt = connection?.linked_at
    ? connection.linked_at instanceof Date
      ? connection.linked_at.toISOString()
      : new Date(connection.linked_at).toISOString()
    : null;

  if (!row) {
    return {
      status: connection ? 'LINKED' : 'INVALID',
      expiresAt: null,
      linkedAt,
      botUsername: env.TELEGRAM_BOT_USERNAME,
    };
  }

  const expiresAt = row.expires_at instanceof Date
    ? row.expires_at.toISOString()
    : new Date(row.expires_at).toISOString();
  const expired = Date.parse(expiresAt) <= Date.now();

  if (row.used_at && connection) {
    return { status: 'LINKED', expiresAt, linkedAt, botUsername: env.TELEGRAM_BOT_USERNAME };
  }
  if (row.invalidated_at) {
    return { status: 'INVALID', expiresAt, linkedAt, botUsername: env.TELEGRAM_BOT_USERNAME };
  }
  if (expired) {
    return { status: 'EXPIRED', expiresAt, linkedAt, botUsername: env.TELEGRAM_BOT_USERNAME };
  }
  return { status: 'PENDING', expiresAt, linkedAt, botUsername: env.TELEGRAM_BOT_USERNAME };
};

export type PendingLink = {
  deviceId: string;
  code: string;
  expiresAt: string;
};

export const bindPendingLink = async (
  chatId: string,
  token: string,
): Promise<PendingLink | null> => {
  const tokenHash = hashToken(token);
  const tokenResult = await db.execute(sql`
    SELECT device_id, code, expires_at
    FROM link_token
    WHERE token_hash = ${tokenHash}
      AND used_at IS NULL
      AND invalidated_at IS NULL
      AND expires_at > now()
    LIMIT 1
  `);
  const tokenRow = toRows<{ device_id: string; code: string; expires_at: Date | string }>(
    tokenResult,
  )[0];
  if (!tokenRow) return null;

  await db.execute(sql`
    INSERT INTO telegram_conn (device_id, chat_id, is_active, linked_at)
    VALUES (${tokenRow.device_id}::uuid, ${chatId}, false, NULL)
    ON CONFLICT (chat_id) DO UPDATE
      SET device_id = EXCLUDED.device_id,
          is_active = false,
          linked_at = NULL,
          disconnected_at = NULL
  `);

  return {
    deviceId: tokenRow.device_id,
    code: tokenRow.code,
    expiresAt:
      tokenRow.expires_at instanceof Date
        ? tokenRow.expires_at.toISOString()
        : new Date(tokenRow.expires_at).toISOString(),
  };
};

export type ConfirmResult =
  | { status: 'linked'; deviceId: string }
  | { status: 'no_pending' }
  | { status: 'expired' }
  | { status: 'bad_code'; attemptsLeft: number };

export const confirmLinkCode = async (
  chatId: string,
  rawCode: string,
): Promise<ConfirmResult> => {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) return { status: 'bad_code', attemptsLeft: MAX_ATTEMPTS };

  const pendingResult = await db.execute(sql`
    SELECT id, device_id
    FROM telegram_conn
    WHERE chat_id = ${chatId} AND is_active = false
    ORDER BY created_at DESC
    LIMIT 1
  `);
  const pending = toRows<{ id: string; device_id: string }>(pendingResult)[0];
  if (!pending) return { status: 'no_pending' };

  const tokenResult = await db.execute(sql`
    SELECT id, expires_at, attempts
    FROM link_token
    WHERE device_id = ${pending.device_id}::uuid
      AND code = ${code}
      AND used_at IS NULL
      AND invalidated_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1
  `);
  const token = toRows<{ id: string; expires_at: Date | string; attempts: number }>(
    tokenResult,
  )[0];

  if (!token) {
    const latest = await db.execute(sql`
      SELECT id, attempts
      FROM link_token
      WHERE device_id = ${pending.device_id}::uuid
        AND used_at IS NULL
        AND invalidated_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1
    `);
    const latestToken = toRows<{ id: string; attempts: number }>(latest)[0];
    if (!latestToken) return { status: 'expired' };
    const attempts = Number(latestToken.attempts ?? 0) + 1;
    if (attempts >= MAX_ATTEMPTS) {
      await db.execute(sql`
        UPDATE link_token SET attempts = ${attempts}, invalidated_at = now()
        WHERE id = ${latestToken.id}::uuid
      `);
      return { status: 'expired' };
    }
    await db.execute(sql`
      UPDATE link_token SET attempts = ${attempts} WHERE id = ${latestToken.id}::uuid
    `);
    return { status: 'bad_code', attemptsLeft: MAX_ATTEMPTS - attempts };
  }

  const expiresAt = token.expires_at instanceof Date
    ? token.expires_at
    : new Date(token.expires_at);
  if (expiresAt.getTime() <= Date.now()) return { status: 'expired' };

  await db.execute(sql`
    UPDATE link_token SET used_at = now()
    WHERE id = ${token.id}::uuid
  `);
  await db.execute(sql`
    UPDATE telegram_conn
    SET is_active = true, linked_at = now(), disconnected_at = NULL
    WHERE id = ${pending.id}::uuid
  `);
  await db.execute(sql`
    UPDATE link_token
    SET invalidated_at = now()
    WHERE device_id = ${pending.device_id}::uuid
      AND used_at IS NULL
      AND invalidated_at IS NULL
  `);

  const { ensurePreference, setNotificationsEnabled } = await import('@/db/queries/preferences');
  await ensurePreference(pending.device_id);
  await setNotificationsEnabled(pending.device_id, true);

  return { status: 'linked', deviceId: pending.device_id };
};

export const unlinkDevice = async (deviceId: string): Promise<boolean> => {
  const result = await db.execute(sql`
    UPDATE telegram_conn
    SET is_active = false, disconnected_at = now()
    WHERE device_id = ${deviceId}::uuid AND is_active = true
    RETURNING id
  `);
  const unlinked = toRows<{ id: string }>(result).length > 0;

  await db.execute(sql`
    UPDATE preference
    SET notifications_enabled = false, updated_at = now()
    WHERE device_id = ${deviceId}::uuid
  `);
  await db.execute(sql`
    DELETE FROM link_token
    WHERE device_id = ${deviceId}::uuid AND used_at IS NULL
  `);
  return unlinked;
};

export type ChatConnection = {
  deviceId: string;
  connectionId: string;
  linkedAt: string | null;
};

export const getChatConnection = async (chatId: string): Promise<ChatConnection | null> => {
  const result = await db.execute(sql`
    SELECT id, device_id, linked_at
    FROM telegram_conn
    WHERE chat_id = ${chatId} AND is_active = true
    ORDER BY linked_at DESC NULLS LAST
    LIMIT 1
  `);
  const row = toRows<{ id: string; device_id: string; linked_at: unknown }>(result)[0];
  if (!row) return null;
  return {
    deviceId: row.device_id,
    connectionId: row.id,
    linkedAt: row.linked_at
      ? row.linked_at instanceof Date
        ? row.linked_at.toISOString()
        : new Date(String(row.linked_at)).toISOString()
      : null,
  };
};
