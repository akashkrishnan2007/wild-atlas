import { z } from 'zod';
import { runApi, forbidden, notFound } from '@/lib/api/errors';
import { deviceRateKey, getDeviceId, getLang } from '@/lib/api/request';
import { enforceRateLimit, RATE_RULES } from '@/lib/api/rate';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { getAlertById, getSafetySettings } from '@/db/queries/alerts';
import {
  ALERT_VIDEO_LANGUAGES,
  type AlertVideoLanguage,
} from '@/lib/alerts/types';
import { ensureAlertVideo, resolveVideoLanguage } from '@/lib/alerts/video';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

type Context = { params: Promise<{ alertId: string }> };

const isVideoLanguage = (value: string): value is AlertVideoLanguage =>
  (ALERT_VIDEO_LANGUAGES as readonly string[]).includes(value);

export async function GET(request: Request, context: Context): Promise<Response> {
  return runApi('GET /api/alerts/[alertId]/video', request, async () => {
    const deviceId = getDeviceId(request);
    if (!deviceId) throw forbidden('PLAN_REQUIRED');
    const settings = await getSafetySettings(deviceId);
    if (settings.planTier !== 'PRO') throw forbidden('PLAN_REQUIRED');

    const key = deviceRateKey(deviceId, 'alert-video');
    await enforceRateLimit(key, RATE_RULES.alertVideo);

    const { alertId } = await context.params;
    if (!z.string().uuid().safeParse(alertId).success) {
      throw notFound('Alert not found.');
    }
    const alert = await getAlertById(alertId);
    if (!alert) throw notFound('Alert not found.');

    const url = new URL(request.url);
    const requested = url.searchParams.get('language') ?? '';
    const language = isVideoLanguage(requested)
      ? requested
      : resolveVideoLanguage(settings.videoLanguage, getLang(request));

    const video = await ensureAlertVideo(alert, language);
    return jsonResponse({ video }, { cache: CACHE_CONTROL.noStore });
  });
}
