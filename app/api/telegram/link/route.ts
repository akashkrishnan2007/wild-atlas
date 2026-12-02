import { runApi } from '@/lib/api/errors';
import { deviceCookie, ensureDevice, withSetCookie } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { createLinkToken } from '@/lib/telegram/link';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/telegram/link', request, async () => {
    const device = ensureDevice(request);
    const { headers: rateHeaders } = await enforceRateLimit(
      `tg-link:${device.id}`,
      RATE_RULES.telegramLink,
    );

    const link = await createLinkToken(device.id);
    const response = jsonResponse(link, {
      status: 201,
      cache: CACHE_CONTROL.noStore,
      headers: rateHeaders,
    });

    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
