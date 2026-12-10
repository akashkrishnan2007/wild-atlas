import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { runApi, unavailable, unprocessable } from '@/lib/api/errors';
import { deviceRateKey, parseJsonBody, requireDevice } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { setPlanTier } from '@/db/queries/alerts';
import { env } from '@/lib/env';
import { logEvent } from '@/lib/logger';

export const runtime = 'nodejs';

const schema = z.object({ code: z.string().min(1).max(64) });

const digest = (value: string): Buffer =>
  createHash('sha256').update(value.trim()).digest();

/**
 * Pilot activation. The invite code is compared in constant time. No payment
 * provider is connected yet; this is deliberately an operator-controlled beta.
 */
export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/plan/activate', request, async () => {
    const device = requireDevice(request);
    await enforceRateLimit(deviceRateKey(device.id, 'plan-activate'), RATE_RULES.planActivate);

    if (!env.BETA_PRO_CODE) throw unavailable('PLAN_NOT_CONFIGURED');
    const body = schema.parse(await parseJsonBody(request, 1024));

    const expected = digest(env.BETA_PRO_CODE);
    const supplied = digest(body.code);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      throw unprocessable('INVALID_CODE');
    }

    await setPlanTier(device.id, 'PRO');
    logEvent('info', { outcome: 'plan_activated', plan: 'PRO' });

    return jsonResponse(
      {
        planTier: 'PRO' as const,
        activated: true,
        message: 'Safety Pass activated on this device.',
      },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}
