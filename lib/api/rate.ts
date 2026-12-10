import { consumeRateLimit, rateLimitHeaders, type RateLimitResult } from '@/lib/rate-limit';
import { rateLimited } from './errors';

export type RateRule = { limit: number; windowSeconds: number };

export const RATE_RULES = {
  corrections: { limit: 5, windowSeconds: 3600 },
  telegramLink: { limit: 10, windowSeconds: 3600 },
  telegramStatus: { limit: 600, windowSeconds: 3600 },
  suggest: { limit: 60, windowSeconds: 60 },
  search: { limit: 60, windowSeconds: 60 },
  probe: { limit: 20, windowSeconds: 60 },
  nearby: { limit: 30, windowSeconds: 60 },
  telegramDigest: { limit: 12, windowSeconds: 60 },
  alertsRefresh: { limit: 4, windowSeconds: 60 },
  alertVideo: { limit: 30, windowSeconds: 60 },
  planActivate: { limit: 6, windowSeconds: 3600 },
  mediaDiscover: { limit: 12, windowSeconds: 60 },
  mediaRefresh: { limit: 3, windowSeconds: 300 },
  mediaSpot: { limit: 120, windowSeconds: 60 },
  locationUpdate: { limit: 60, windowSeconds: 60 },
  trips: { limit: 10, windowSeconds: 86_400 },
} as const satisfies Record<string, RateRule>;

/**
 * Consumes one unit from the fixed window. A rejected request throws a 429
 * with Retry-After; an allowed request returns the headers to echo.
 */
export const enforceRateLimit = async (
  key: string,
  rule: RateRule,
): Promise<{ result: RateLimitResult; headers: Record<string, string> }> => {
  const result = await consumeRateLimit(key, rule.limit, rule.windowSeconds);
  if (!result.allowed) throw rateLimited(result.retryAfter, result.limit);
  return { result, headers: rateLimitHeaders(result) };
};
