import { runApi } from '@/lib/api/errors';
import { requireCronAuth } from '@/lib/api/request';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { decodeGeohash } from '@/lib/geo';
import { logEvent } from '@/lib/logger';
import { expireOldAlerts, getAlertRecipients } from '@/db/queries/alerts';
import { ingestAlerts } from '@/lib/alerts/ingest';
import { sendSafetyAlertsForDevice } from '@/lib/alerts/deliver';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Two jobs in one endpoint:
 * 1. Refresh forecasts and publisher advisories.
 * 2. Push proactive RED alerts to linked Telegram chats whose last home cell is
 *    inside the alert footprint. AMBER waits for a user-triggered digest.
 */
export async function POST(request: Request): Promise<Response> {
  return runApi('POST /api/cron/alerts', request, async () => {
    requireCronAuth(request);
    const startedAt = Date.now();

    const ingest = await ingestAlerts({ force: false });
    const expired = await expireOldAlerts();
    const recipients = await getAlertRecipients(500);

    let sent = 0;
    let blocked = 0;
    let skippedNoCell = 0;

    // Ten at a time keeps well inside Telegram's global rate limit.
    for (let index = 0; index < recipients.length; index += 10) {
      const batch = recipients.slice(index, index + 10);
      const results = await Promise.all(
        batch.map(async (recipient) => {
          const center = decodeGeohash(recipient.homeGeohash5);
          if (!center) {
            skippedNoCell += 1;
            return null;
          }
          return sendSafetyAlertsForDevice({
            deviceId: recipient.deviceId,
            chatId: recipient.chatId,
            lat: center.lat,
            lon: center.lon,
            language: recipient.language,
            radiusM: recipient.safetyRadiusM,
            planTier: recipient.planTier,
            only: ['RED'],
            max: 1,
          });
        }),
      );
      for (const result of results) {
        if (!result) continue;
        sent += result.sent;
        if (result.blocked) blocked += 1;
      }
    }

    const durationMs = Date.now() - startedAt;
    logEvent('info', {
      job: 'alerts-sweep',
      outcome: ingest.ok ? 'ok' : 'partial',
      inserted: ingest.inserted,
      recipients: recipients.length,
      sent,
      blocked,
      latency_ms: durationMs,
    });

    return jsonResponse(
      {
        ok: ingest.ok,
        job: 'alerts-sweep',
        ingest,
        expired,
        recipients: recipients.length,
        sent,
        blocked,
        skippedNoCell,
        durationMs,
      },
      { cache: CACHE_CONTROL.noStore },
    );
  });
}

/** Vercel Cron invokes GET; operators can also trigger a sweep manually. */
export const GET = POST;
