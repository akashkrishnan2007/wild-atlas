import { z } from 'zod';
import { ensureDeviceRow } from '@/db/queries/devices';
import { getActiveChatIdForDevice, startLocationSession } from '@/db/queries/location';
import { ensurePreference, getPreferences } from '@/db/queries/preferences';
import { runApi } from '@/lib/api/errors';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { deviceCookie, ensureDevice, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';

export const runtime = 'nodejs';

const startSchema = z.object({
  source: z.literal('PWA').optional(),
  ttlSeconds: z.number().int().min(60).max(28_800).optional(),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/location/start', request, async () => {
    const device = ensureDevice(request);
    const { headers: rateHeaders } = await enforceRateLimit(
      `loc-start:${device.id}`,
      RATE_RULES.locationUpdate,
    );

    let parsed: z.infer<typeof startSchema> = {};
    try {
      const text = await request.text();
      if (text.trim()) {
        parsed = startSchema.parse(JSON.parse(text));
      }
    } catch {
      parsed = {};
    }

    await ensureDeviceRow(device.id);
    await ensurePreference(device.id);

    const [session, chatId, prefs] = await Promise.all([
      startLocationSession(device.id, 'PWA', parsed.ttlSeconds ?? 1800),
      getActiveChatIdForDevice(device.id),
      getPreferences(device.id),
    ]);

    const response = jsonResponse(
      {
        session,
        telegramLinked: Boolean(chatId),
        notificationsEnabled: prefs.notificationsEnabled,
      },
      {
        status: 201,
        cache: CACHE_CONTROL.noStore,
        headers: rateHeaders,
      },
    );

    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
