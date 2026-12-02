import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { parseJsonBody, requireDevice } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getLinkStatus } from '@/lib/telegram/link';

export const runtime = 'nodejs';

const bodySchema = z.object({
  token: z.string().min(16).max(256),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/telegram/link/status', request, async () => {
    const device = requireDevice(request);
    const { headers: rateHeaders } = await enforceRateLimit(
      `tg-status:${device.id}`,
      RATE_RULES.telegramStatus,
    );
    const body = bodySchema.parse(await parseJsonBody(request, 8 * 1024));
    const status = await getLinkStatus(device.id, body.token);
    return jsonResponse(status, { cache: CACHE_CONTROL.noStore, headers: rateHeaders });
  });
}
