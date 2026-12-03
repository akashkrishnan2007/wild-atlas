import { z } from 'zod';
import { ensureDeviceRow } from '@/db/queries/devices';
import { getActiveChatIdForDevice, touchLocationSession } from '@/db/queries/location';
import { getNearbyPlaceCards } from '@/db/queries/places';
import { ensurePreference, getPreferences } from '@/db/queries/preferences';
import { runApi } from '@/lib/api/errors';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { deviceCookie, ensureDevice, parseJsonBody, withSetCookie } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { convexHull, inRegion } from '@/lib/geo';
import { searchPlacesNearby, toNearbyPlaceCard } from '@/lib/places/google-places';
import { FACETS } from '@/lib/taxonomy';
import { evaluateAndSendTelegramDigest } from '@/lib/telegram/notify';

export const runtime = 'nodejs';

const updateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative().optional(),
  sessionId: z.string().uuid().optional(),
  radiusM: z.union([z.literal(5000), z.literal(10000), z.literal(15000), z.literal(25000)]).optional(),
  facets: z.array(z.enum(FACETS)).max(7).optional(),
  limit: z.number().int().min(1).max(60).optional(),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/location/update', request, async () => {
    const body = updateSchema.parse(await parseJsonBody(request, 8 * 1024));
    const device = ensureDevice(request);

    const { headers: rateHeaders } = await enforceRateLimit(
      `loc-update:${device.id}`,
      RATE_RULES.locationUpdate,
    );

    await ensureDeviceRow(device.id);
    await ensurePreference(device.id);

    const [session, prefs, chatId] = await Promise.all([
      touchLocationSession(device.id, 'PWA', 1800, body.sessionId),
      getPreferences(device.id),
      getActiveChatIdForDevice(device.id),
    ]);

    const radiusM = body.radiusM ?? prefs.radiusM;
    const facets = body.facets ?? prefs.facets;
    const inCurrentRegion = inRegion(body.lat, body.lon);

    const dbPlaces = inCurrentRegion
      ? await getNearbyPlaceCards({
          lat: body.lat,
          lon: body.lon,
          radiusM,
          facets,
          limit: body.limit ?? 30,
          recommendableOnly: true,
        })
      : [];

    const places = [...dbPlaces];
    if (places.length < 3) {
      const gpNearby = await searchPlacesNearby(
        body.lat,
        body.lon,
        radiusM,
        undefined,
        undefined,
        'DISTANCE',
      );
      const seenIds = new Set(places.map((p) => p.slug));
      for (const gp of gpNearby) {
        const gpSlug = `google-${gp.place_id}`;
        if (seenIds.has(gp.place_id) || seenIds.has(gpSlug)) continue;
        seenIds.add(gp.place_id);
        seenIds.add(gpSlug);
        places.push(toNearbyPlaceCard(gp, { lat: body.lat, lon: body.lon }));
        if (places.length >= (body.limit ?? 30)) break;
      }
    }

    const hull = convexHull(
      places.map((p) => ({ lon: p.accessPoint.lon, lat: p.accessPoint.lat })),
    );

    const telegram = chatId
      ? await evaluateAndSendTelegramDigest({
          deviceId: device.id,
          chatId,
          lat: body.lat,
          lon: body.lon,
          source: 'PWA',
          explicitNearby: false,
        })
      : { sent: false as const, reason: 'NOT_LINKED' as const };

    const response = jsonResponse(
      {
        session,
        inRegion: inCurrentRegion,
        radiusM,
        count: places.length,
        places,
        hull,
        telegramLinked: Boolean(chatId),
        telegram,
      },
      {
        cache: CACHE_CONTROL.noStore,
        headers: rateHeaders,
      },
    );

    return device.isNew ? withSetCookie(response, deviceCookie(device.id)) : response;
  });
}
