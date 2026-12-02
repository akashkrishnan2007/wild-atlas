import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import type { CorrectionField } from '@/lib/corrections';
import { toRows } from './util';

export const findPublicPlaceId = async (slug: string): Promise<string | null> => {
  const result = await db.execute(sql`
    SELECT id FROM public_place WHERE slug = ${slug} LIMIT 1
  `);
  const row = toRows<{ id: string }>(result)[0];
  return row?.id ?? null;
};

export const insertCorrection = async (input: {
  placeId: string;
  deviceId: string;
  field: CorrectionField;
  message: string;
  channel: 'WEB' | 'TELEGRAM';
}): Promise<{ id: string; status: string; createdAt: string } | null> => {
  const result = await db.execute(sql`
    INSERT INTO correction (place_id, device_id, field, message, channel, status)
    VALUES (
      ${input.placeId}::uuid,
      ${input.deviceId}::uuid,
      ${input.field},
      ${input.message},
      ${input.channel},
      'OPEN'
    )
    RETURNING id, status, created_at
  `);
  const row = toRows<{ id: string; status: string; created_at: Date | string }>(result)[0];
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    createdAt: row.created_at instanceof Date
      ? row.created_at.toISOString()
      : new Date(row.created_at).toISOString(),
  };
};

export const insertTelegramCorrection = async (input: {
  placeId: string;
  deviceId: string;
  field: CorrectionField;
  message: string;
}): Promise<string | null> => {
  const row = await insertCorrection({ ...input, channel: 'TELEGRAM' });
  return row?.id ?? null;
};
