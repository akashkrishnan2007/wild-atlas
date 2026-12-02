import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { runApi } from '@/lib/api/errors';
import { requireCronAuth } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { logEvent } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const countRows = (result: unknown): number => {
  const rows = result as unknown as Array<unknown>;
  return Array.isArray(rows) ? rows.length : 0;
};

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/cron/purge', request, async () => {
    requireCronAuth(request);
    const startedAt = Date.now();

    const sessions = await db.execute(sql`
      DELETE FROM location_session
      WHERE started_at < now() - interval '90 days'
      RETURNING id
    `);
    const notifications = await db.execute(sql`
      DELETE FROM notification
      WHERE created_at < now() - interval '90 days'
      RETURNING id
    `);
    const tokens = await db.execute(sql`
      DELETE FROM link_token
      WHERE expires_at < now() - interval '1 day'
      RETURNING id
    `);
    const updates = await db.execute(sql`
      DELETE FROM telegram_update
      WHERE received_at < now() - interval '30 days'
      RETURNING update_id
    `);
    const limits = await db.execute(sql`
      DELETE FROM rate_limit
      WHERE expires_at < now() - interval '1 day'
      RETURNING key
    `);

    const deleted = {
      location_session: countRows(sessions),
      notification: countRows(notifications),
      link_token: countRows(tokens),
      telegram_update: countRows(updates),
      rate_limit: countRows(limits),
    };
    const durationMs = Date.now() - startedAt;

    logEvent('info', {
      job: 'purge',
      outcome: 'ok',
      count: Object.values(deleted).reduce((sum, value) => sum + value, 0),
      latency_ms: durationMs,
    });

    return jsonResponse(
      { ok: true, job: 'purge', deleted, durationMs },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
