import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { logEvent } from '@/lib/logger';

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  reset: number;
  retryAfter: number;
  source: 'db' | 'memory';
};

type MemoryBucket = { count: number; resetAt: number };

const buckets: Map<string, MemoryBucket> =
  (globalThis as unknown as { __waRateBuckets?: Map<string, MemoryBucket> }).__waRateBuckets ??
  new Map<string, MemoryBucket>();

if (process.env.NODE_ENV !== 'production') {
  (globalThis as unknown as { __waRateBuckets?: Map<string, MemoryBucket> }).__waRateBuckets =
    buckets;
}

const memoryConsume = (
  key: string,
  limit: number,
  windowSeconds: number,
): RateLimitResult => {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const resetAt = Math.ceil(now / windowMs) * windowMs;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt });
    if (buckets.size > 10_000) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
    }
    return {
      allowed: 1 <= limit,
      limit,
      remaining: Math.max(0, limit - 1),
      reset: Math.floor(resetAt / 1000),
      retryAfter: 0,
      source: 'memory',
    };
  }

  existing.count += 1;
  const allowed = existing.count <= limit;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - existing.count),
    reset: Math.floor(existing.resetAt / 1000),
    retryAfter: allowed ? 0 : Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    source: 'memory',
  };
};

/**
 * Fixed-window rate limiting backed by the `rate_limit` table. If the
 * database is unreachable we degrade to an in-process bucket instead of
 * taking the whole endpoint down.
 */
export const consumeRateLimit = async (
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> => {
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000);
  const expiresAt = new Date(windowStart.getTime() + windowSeconds * 1000);

  try {
    const result = await db.execute(sql`
      INSERT INTO rate_limit (key, window_start, count, expires_at)
      VALUES (
        ${key},
        ${windowStart.toISOString()}::timestamptz,
        1,
        ${expiresAt.toISOString()}::timestamptz
      )
      ON CONFLICT (key, window_start)
      DO UPDATE SET count = rate_limit.count + 1
      RETURNING count
    `);
    const rows = result as unknown as Array<{ count: number | string }>;
    const count = Number(rows[0]?.count ?? 1);
    const allowed = count <= limit;
    return {
      allowed,
      limit,
      remaining: Math.max(0, limit - count),
      reset: Math.floor(expiresAt.getTime() / 1000),
      retryAfter: allowed ? 0 : Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000)),
      source: 'db',
    };
  } catch (error) {
    logEvent('warn', {
      outcome: 'rate_limit_db_fallback',
      reason: error instanceof Error ? error.name : 'unknown',
    });
    return memoryConsume(key, limit, windowSeconds);
  }
};

export const rateLimitHeaders = (result: RateLimitResult): Record<string, string> => ({
  'X-RateLimit-Limit': String(result.limit),
  'X-RateLimit-Remaining': String(result.remaining),
  'X-RateLimit-Reset': String(result.reset),
  ...(result.allowed ? {} : { 'Retry-After': String(result.retryAfter) }),
});
