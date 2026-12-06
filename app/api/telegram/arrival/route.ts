import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { deviceCookie, ensureDevice, parseJsonBody, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { evaluateAndSendTelegramDigest } from '@/lib/telegram/notify';
import { getActiveChatIdForDevice } from '@/db/queries/location';
import { getPreferences } from '@/db/queries/preferences';

export const runtime = 'nodejs';
export const maxDuration = 300;

const arrivalSchema = z.object({
  deviceId: z.string().uuid(),
  placeId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  source: z.enum(['PWA', 'TELEGRAM_LIVE']),
  trigger: z.enum(['GEOFENCE', 'MANUAL_CHECKIN', 'SEARCH', 'RADIUS_EXPAND']).default('MANUAL_CHECKIN'),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/telegram/arrival', request, async () => {
    const body = arrivalSchema.parse(await parseJsonBody(request, 8 * 1024));
    const device = ensureDevice(request);

    const { headers: rateHeaders } = await enforceRateLimit(
      `tg-arrival:${device.id}`,
      RATE_RULES.telegramLink,
    );

    // Verify the device matches (or allow if it's the same device)
    if (body.deviceId !== device.id) {
      return jsonResponse(
        { sent: false, reason: 'DEVICE_MISMATCH' },
        { status: 400, cache: CACHE_CONTROL.noStore, headers: rateHeaders },
      );
    }

    const [chatId, prefs] = await Promise.all([
      getActiveChatIdForDevice(device.id),
      getPreferences(device.id),
    ]);

    if (!chatId) {
      return jsonResponse(
        { sent: false, reason: 'NOT_LINKED' },
        { status: 400, cache: CACHE_CONTROL.noStore, headers: rateHeaders },
      );
    }

    if (!prefs.notificationsEnabled && body.trigger !== 'MANUAL_CHECKIN') {
      return jsonResponse(
        { sent: false, reason: 'NOTIFICATIONS_OFF' },
        { status: 400, cache: CACHE_CONTROL.noStore, headers: rateHeaders },
      );
    }

    const triggerMap: Record<string, 'DIGEST' | 'ARRIVAL' | 'SEARCH' | 'RADIUS_EXPAND'> = {
      GEOFENCE: 'ARRIVAL',
      MANUAL_CHECKIN: 'ARRIVAL',
      SEARCH: 'SEARCH',
      RADIUS_EXPAND: 'RADIUS_EXPAND',
    };

    const result = await evaluateAndSendTelegramDigest({
      deviceId: device.id,
      chatId,
      lat: body.lat,
      lon: body.lon,
      source: body.source,
      explicitNearby: body.trigger === 'MANUAL_CHECKIN' || body.trigger === 'SEARCH',
      trigger: triggerMap[body.trigger] ?? 'ARRIVAL',
    });

    return jsonResponse(
      {
        sent: result.sent,
        reason: result.sent ? undefined : result.reason,
        placesCount: 'placesCount' in result ? result.placesCount : undefined,
        topSlug: 'topSlug' in result ? result.topSlug : undefined,
      },
      { cache: CACHE_CONTROL.noStore, headers: rateHeaders },
    );
  });
}