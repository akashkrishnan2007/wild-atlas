import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { ensureAlertsSchema } from '@/db/queries/alerts-schema';
import { runApi } from '@/lib/api/errors';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/health', request, async () => {
    const startedAt = Date.now();
    await db.execute(sql`SELECT 1`);

    // Probe the public_place view so schema errors surface here with the real
    // Postgres message rather than as a generic "Failed query" on the home page.
    let viewStatus = 'ok';
    let viewError: string | null = null;
    try {
      await ensureAlertsSchema();
      await db.execute(sql`SELECT count(*) FROM public_place`);
    } catch (err) {
      viewStatus = 'error';
      viewError = err instanceof Error ? err.message : String(err);
    }

    return jsonResponse(
      {
        ok: viewStatus === 'ok',
        db: 'up',
        view: viewStatus,
        viewError,
        latencyMs: Date.now() - startedAt,
        version: process.env.npm_package_version ?? '0.1.0',
        time: new Date().toISOString(),
      },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
