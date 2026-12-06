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
  return runApi('POST /api/cron/telegram', request, async () => {
    requireCronAuth(request);
    const startedAt = Date.now();

    const expired = await db.execute(sql`
      UPDATE location_session
      SET status = 'EXPIRED'
      WHERE status = 'ACTIVE'
        AND last_location_at < now() - interval '5 minutes'
      RETURNING id
    `);
    const expiredSessions = countRows(expired);

    const expiredSearchCells = await db.execute(sql`
      UPDATE preference
      SET last_search_geohash5 = NULL,
          last_search_at = NULL
      WHERE last_search_at < now() - interval '24 hours'
      RETURNING device_id
    `);
    const clearedSearchCells = countRows(expiredSearchCells);

    const stuck = await db.execute(sql`
      UPDATE telegram_update
      SET attempts = attempts + 1,
          last_error = 'stuck'
      WHERE processed_at IS NULL
        AND received_at < now() - interval '5 minutes'
      RETURNING update_id
    `);
    const stuckUpdates = countRows(stuck);

    const pending = await db.execute(sql`
      SELECT count(*)::int AS pending
      FROM notification
      WHERE status = 'PENDING'
        AND created_at < now() - interval '5 minutes'
    `);
    const pendingRows = pending as unknown as Array<{ pending: number | string }>;
    const pendingRetries = Number(pendingRows[0]?.pending ?? 0) || 0;

    const durationMs = Date.now() - startedAt;
    logEvent('info', {
      job: 'telegram-sweeper',
      outcome: 'ok',
      count: expiredSessions + stuckUpdates + pendingRetries + clearedSearchCells,
      latency_ms: durationMs,
    });

    return jsonResponse(
      {
        ok: true,
        job: 'telegram-sweeper',
        scanned: expiredSessions + stuckUpdates + pendingRetries + clearedSearchCells,
        expiredSessions,
        stuckUpdates,
        clearedSearchCells,
        durationMs,
      },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
