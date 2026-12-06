import { z } from 'zod';
import { after } from 'next/server';
import { getActiveChatIdForDevice } from '@/db/queries/location';
import { getTownPoint } from '@/db/queries/towns';
import { runApi } from '@/lib/api/errors';
import { deviceRateKey, getDeviceId, parseJsonBody } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { evaluateAndSendTelegramDigest } from '@/lib/telegram/notify';

export const runtime = 'nodejs';
export const maxDuration = 300;

const digestSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  radiusM: z
    .union([z.literal(5000), z.literal(10000), z.literal(15000), z.literal(25000)])
    .optional(),
  town: z.string().min(1).max(80).optional(),
});

/**
 * Sends a nearby digest after an explicit website search action such as
 * selecting a base town or changing the radius. Runs after the response so the
 * UI stays fast even on a cold social-discovery call.
 */
export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/telegram/digest', request, async () => {
    const body = digestSchema.parse(await parseJsonBody(request, 2 * 1024));
    const deviceId = getDeviceId(request);
    if (!deviceId) {
      return jsonResponse(
        { queued: false, reason: 'NO_DEVICE' },
        { cache: CACHE_CONTROL.noStore },
      );
    }

    const { headers } = await enforceRateLimit(
      deviceRateKey(deviceId, 'telegram-digest'),
      RATE_RULES.telegramDigest,
    );

    const chatId = await getActiveChatIdForDevice(deviceId);
    if (!chatId) {
      return jsonResponse(
        { queued: false, reason: 'NOT_LINKED' },
        { cache: CACHE_CONTROL.noStore, headers },
      );
    }

    let lat = body.lat;
    let lon = body.lon;
    if (body.town) {
      const point = await getTownPoint(body.town);
      if (!point) {
        return jsonResponse(
          { queued: false, reason: 'UNKNOWN_TOWN' },
          { cache: CACHE_CONTROL.noStore, headers },
        );
      }
      lat = point.lat;
      lon = point.lon;
    }

    if (typeof lat !== 'number' || typeof lon !== 'number') {
      return jsonResponse(
        { queued: false, reason: 'NO_LOCATION' },
        { cache: CACHE_CONTROL.noStore, headers },
      );
    }

    const resolvedLat = lat;
    const resolvedLon = lon;

    after(async () => {
      await evaluateAndSendTelegramDigest({
        deviceId,
        chatId,
        lat: resolvedLat,
        lon: resolvedLon,
        source: 'PWA',
        explicitNearby: true,
        trigger: 'SEARCH',
        radiusM: body.radiusM,
      }).catch(() => {});
    });

    return jsonResponse(
      { queued: true },
      { cache: CACHE_CONTROL.noStore, headers },
    );
  });
}
