import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { runApi } from '@/lib/api/errors';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/health', request, async () => {
    const startedAt = Date.now();
    await db.execute(sql`SELECT 1`);
    return jsonResponse(
      {
        ok: true,
        db: 'up',
        latencyMs: Date.now() - startedAt,
        version: process.env.npm_package_version ?? '0.1.0',
        time: new Date().toISOString(),
      },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
