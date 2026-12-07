import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { deviceCookie, ensureDevice, isUuid, parseJsonBody, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { evaluateAndSendTelegramDigest } from '@/lib/telegram/notify';
import { getDossier } from '@/db/queries/dossier';
import { getActiveChatIdForDevice } from '@/db/queries/location';
import { getPreferences } from '@/db/queries/preferences';

export const runtime = 'nodejs';
export const maxDuration = 300;

const arrivalSchema = z.object({
  /**
   * Legacy clients send `'current'` or an empty string here. The authoritative
   * identity is the HttpOnly `wa_device` cookie, so this field is optional and
   * only checked when it is a real UUID.
   */
  deviceId: z.string().optional(),
  /** Place slug from the dossier URL. */
  placeId: z.string().min(1).max(200),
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

    const respond = (payload: Record<string, unknown>, status = 200): Response => {
      const response = jsonResponse(payload, {
        status,
        cache: CACHE_CONTROL.noStore,
        headers: rateHeaders,
      });
      return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
    };

    // Only reject a genuinely different device. The old client sent 'current'
    // as a placeholder, which must not block a valid cookie-bound request.
    if (body.deviceId && isUuid(body.deviceId) && body.deviceId !== device.id) {
      return respond({ sent: false, reason: 'DEVICE_MISMATCH' }, 400);
    }

    const [chatId, prefs] = await Promise.all([
      getActiveChatIdForDevice(device.id),
      getPreferences(device.id),
    ]);

    if (!chatId) {
      return respond({ sent: false, reason: 'NOT_LINKED' }, 400);
    }

    if (!prefs.notificationsEnabled && body.trigger !== 'MANUAL_CHECKIN') {
      return respond({ sent: false, reason: 'NOTIFICATIONS_OFF' }, 400);
    }

    // The arrival card is built from the dossier, not from a bare slug, so the
    // gate window, last-mile warning and photos are the reviewed values.
    const lookup = await getDossier(body.placeId).catch(() => null);
    const focusPlace = lookup?.status === 'ok' ? lookup.dossier : null;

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
      focusPlace,
    });

    return respond({
      sent: result.sent,
      reason: result.sent ? undefined : result.reason,
      placesCount: 'placesCount' in result ? result.placesCount : undefined,
      topSlug: 'topSlug' in result ? result.topSlug : undefined,
    });
  });
}
