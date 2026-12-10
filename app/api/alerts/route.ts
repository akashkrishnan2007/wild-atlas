import { after } from 'next/server';
import { z } from 'zod';
import { runApi } from '@/lib/api/errors';
import {
  deviceRateKey,
  getDeviceId,
  getLang,
  ipHash,
  parseJsonBody,
} from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import {
  getActiveAlertsNear,
  getAlertSourceHealth,
  getSafetySettings,
} from '@/db/queries/alerts';
import type { AlertsResponse, SafetyAlertDto } from '@/lib/alerts/types';
import { ingestAlerts, ingestWeather } from '@/lib/alerts/ingest';
import { attachAlertVideos, resolveVideoLanguage } from '@/lib/alerts/video';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const RADII = [5000, 10000, 15000, 25000] as const;

const radiusSchema = z.union([
  z.literal(5000),
  z.literal(10000),
  z.literal(15000),
  z.literal(25000),
]);

/** FREE keeps every RED alert and advisories inside 10 km. PRO sees the rest. */
const FREE_VISIBLE_RADIUS_M = 10_000;

const readPoint = (
  request: Request,
): { lat: number; lon: number } | null => {
  const url = new URL(request.url);
  const latRaw = url.searchParams.get('lat');
  const lonRaw = url.searchParams.get('lon');
  if (latRaw === null || lonRaw === null || latRaw.trim() === '' || lonRaw.trim() === '') {
    return null;
  }
  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
};

const readRadius = (request: Request, fallback: number): number => {
  const raw = Number(new URL(request.url).searchParams.get('radiusM'));
  return (RADII as readonly number[]).includes(raw) ? raw : fallback;
};

const buildResponse = async (options: {
  request: Request;
  refresh?: boolean;
}): Promise<AlertsResponse> => {
  const request = options.request;
  const deviceId = getDeviceId(request);
  const lang = getLang(request);
  const settings = await getSafetySettings(deviceId);

  let sources = await getAlertSourceHealth();
  const weatherChecked = sources.find((source) => source.key === 'open-meteo')?.lastCheckedAt;

  // First visit after a deploy: fetch forecasts synchronously so the map is not
  // empty. Publisher RSS and Firecrawl run after the response (or on POST).
  if (!weatherChecked) {
    await ingestWeather().catch(() => undefined);
    sources = await getAlertSourceHealth();
  }

  if (options.refresh) {
    await ingestAlerts({ force: true }).catch(() => undefined);
    sources = await getAlertSourceHealth();
  } else {
    try {
      after(async () => {
        await ingestAlerts().catch(() => undefined);
      });
    } catch {
      // Non-request invocations (e.g. unit tests) have no Next after() scope.
    }
  }

  const point = readPoint(request);
  const radiusM = point ? readRadius(request, settings.radiusM) : null;
  const all = await getActiveAlertsNear({
    lat: point?.lat ?? null,
    lon: point?.lon ?? null,
    radiusM: radiusM ?? settings.radiusM,
    limit: 30,
  });

  let visible: SafetyAlertDto[] = all;
  let lockedCount = 0;
  if (settings.planTier === 'FREE') {
    visible = all.filter((alert) => {
      if (alert.severity === 'RED') return true;
      if (alert.distanceM === null) return alert.severity !== 'GREEN';
      return alert.distanceM <= FREE_VISIBLE_RADIUS_M;
    });
    lockedCount = all.length - visible.length;
  }

  if (settings.planTier === 'PRO' && visible.length > 0) {
    const videoLanguage = resolveVideoLanguage(settings.videoLanguage, lang);
    visible = await attachAlertVideos(visible, videoLanguage, 1);
  }

  return {
    count: visible.length,
    alerts: visible,
    meta: {
      generatedAt: new Date().toISOString(),
      locationKnown: Boolean(point),
      radiusM,
      planTier: settings.planTier,
      safetyAlertsEnabled: settings.enabled,
      safetyVideoLanguage: settings.videoLanguage,
      region: 'Coimbatore district + 60 km',
      lockedCount,
      sources,
    },
  };
};

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/alerts', request, async () => {
    const body = await buildResponse({ request });
    return jsonResponse(body, { cache: CACHE_CONTROL.noStore });
  });
}

const refreshSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  radiusM: radiusSchema.optional(),
});

export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/alerts', request, async () => {
    const parsed = refreshSchema.parse(await parseJsonBody(request, 2 * 1024));
    const deviceId = getDeviceId(request);
    const key = deviceId
      ? deviceRateKey(deviceId, 'alerts-refresh')
      : `alerts-refresh:ip:${ipHash(request)}`;
    await enforceRateLimit(key, RATE_RULES.alertsRefresh);

    // The point may arrive in the body; forward it as query parameters so the
    // shared reader does not need a second code path.
    const url = new URL(request.url);
    if (parsed.lat != null) url.searchParams.set('lat', parsed.lat.toString());
    if (parsed.lon != null) url.searchParams.set('lon', parsed.lon.toString());
    if (parsed.radiusM != null) url.searchParams.set('radiusM', parsed.radiusM.toString());

    const body = await buildResponse({
      request: new Request(url, { headers: request.headers }),
      refresh: true,
    });
    return jsonResponse(body, { cache: CACHE_CONTROL.noStore });
  });
}
