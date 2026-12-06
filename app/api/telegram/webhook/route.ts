import { timingSafeEqual } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { after } from 'next/server';
import { db } from '@/db/client';
import { env } from '@/lib/env';
import { ApiError, forbidden, runApi } from '@/lib/api/errors';
import { logEvent } from '@/lib/logger';
import { processTelegramUpdate } from '@/lib/telegram/process';
import { isTelegramUpdate, updateKind } from '@/lib/telegram/update';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const MAX_BODY_BYTES = 1024 * 1024;

const safeEqual = (received: string, expected: string): boolean => {
  const a = Buffer.from(received, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

const ok = (): Response =>
  new Response('ok', {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/telegram/webhook', request, async () => {
    const received = request.headers.get('x-telegram-bot-api-secret-token') ?? '';
    if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(received, env.TELEGRAM_WEBHOOK_SECRET)) {
      throw forbidden('Invalid webhook secret.');
    }

    const declared = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      throw new ApiError('PAYLOAD_TOO_LARGE', 'Webhook body is too large.');
    }

    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
      throw new ApiError('PAYLOAD_TOO_LARGE', 'Webhook body is too large.');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return ok();
    }
    if (!isTelegramUpdate(parsed)) return ok();

    const update = parsed;
    const kind = updateKind(update);

    const inserted = await db.execute(sql`
      INSERT INTO telegram_update (update_id, kind)
      VALUES (${update.update_id}, ${kind})
      ON CONFLICT (update_id) DO NOTHING
      RETURNING update_id
    `);
    const rows = inserted as unknown as Array<{ update_id: string | number }>;
    if (!rows || rows.length === 0) return ok();

    after(async () => {
      try {
        await processTelegramUpdate(update);
      } catch (error) {
        logEvent('error', {
          update_id: String(update.update_id),
          kind,
          outcome: 'telegram_process_failed',
          reason: error instanceof Error ? error.name : 'unknown',
        });
      }
    });

    return ok();
  });
}
