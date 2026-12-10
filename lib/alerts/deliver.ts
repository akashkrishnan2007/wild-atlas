import { deactivateChatConnection } from '@/db/queries/location';
import {
  countAmberDeliveriesToday,
  getActiveAlertsNear,
  getDeliveredAlertIds,
  getSafetySettings,
  recordAlertDelivery,
} from '@/db/queries/alerts';
import { logEvent } from '@/lib/logger';
import type { Language } from '@/lib/taxonomy';
import { sendMessage } from '@/lib/telegram/api';
import { renderSafetyAlert } from '@/lib/telegram/templates';
import type { AlertSeverity, PlanTier } from './types';
import { ensureAlertVideo, resolveVideoLanguage } from './video';

export const FREE_VISIBLE_RADIUS_M = 10_000;

export type SafetyDeliveryInput = {
  deviceId: string;
  chatId: string;
  lat: number;
  lon: number;
  language: Language;
  /** Restrict a passive cron sweep to immediate danger. */
  only?: AlertSeverity[];
  max?: number;
  radiusM?: number;
  planTier?: PlanTier;
};

export type SafetyDeliveryResult = {
  sent: number;
  alertIds: string[];
  blocked: boolean;
};

/**
 * Sends at most two safety messages. RED is never gated by plan, quiet hours,
 * pause, daily place limits or arrival suppression. AMBER follows the plan
 * breadth and a small daily cap so a busy weather week cannot spam a family.
 */
export const sendSafetyAlertsForDevice = async (
  input: SafetyDeliveryInput,
): Promise<SafetyDeliveryResult> => {
  const settings = await getSafetySettings(input.deviceId);
  if (!settings.enabled) return { sent: 0, alertIds: [], blocked: false };

  const planTier = input.planTier ?? settings.planTier;
  const language = input.language;
  const alerts = await getActiveAlertsNear({
    lat: input.lat,
    lon: input.lon,
    radiusM: input.radiusM ?? settings.radiusM,
    limit: 20,
  }).catch(() => []);

  const allowed = new Set<AlertSeverity>(input.only ?? ['RED', 'AMBER']);
  const delivered = await getDeliveredAlertIds(input.deviceId, 24).catch(() => new Set<string>());
  const amberSentToday = await countAmberDeliveriesToday(input.deviceId).catch(() => 0);
  const amberCap = planTier === 'PRO' ? 6 : 1;

  const candidates = alerts.filter((alert) => {
    if (!allowed.has(alert.severity)) return false;
    if (delivered.has(alert.id)) return false;
    if (alert.severity === 'AMBER') {
      if (amberSentToday >= amberCap) return false;
      if (
        planTier === 'FREE' &&
        alert.distanceM !== null &&
        alert.distanceM > FREE_VISIBLE_RADIUS_M
      ) {
        return false;
      }
    }
    return true;
  });

  const max = Math.min(2, Math.max(1, input.max ?? 2));
  const selected = candidates.slice(0, max);
  let sent = 0;
  const alertIds: string[] = [];

  for (const alert of selected) {
    let video:
      | { url: string; title: string; language: string }
      | null = null;
    if (planTier === 'PRO' && alert.severity !== 'GREEN') {
      const languageCode = resolveVideoLanguage(settings.videoLanguage, language);
      const resolved = await ensureAlertVideo(alert, languageCode).catch(() => null);
      if (resolved) {
        video = {
          url: resolved.url,
          title: resolved.title,
          language:
            languageCode === 'ta' ? 'Tamil' : languageCode === 'hi' ? 'Hindi' : 'English',
        };
      }
    }

    const { text, keyboard } = renderSafetyAlert(alert, {
      lang: language,
      planTier,
      origin: { lat: input.lat, lon: input.lon },
      video,
    });

    const result = await sendMessage({
      chatId: input.chatId,
      text,
      replyMarkup: keyboard,
    });

    if (result.ok) {
      await recordAlertDelivery({
        alertId: alert.id,
        deviceId: input.deviceId,
        status: 'SENT',
      }).catch(() => undefined);
      sent += 1;
      alertIds.push(alert.id);
      continue;
    }

    if (result.skipped) break;
    await recordAlertDelivery({
      alertId: alert.id,
      deviceId: input.deviceId,
      status: 'FAILED',
      error: result.reason,
    }).catch(() => undefined);

    if (result.blocked) {
      await deactivateChatConnection(input.chatId).catch(() => undefined);
      logEvent('warn', {
        outcome: 'safety_alert_blocked',
        reason: result.reason,
        severity: alert.severity,
      });
      return { sent, alertIds, blocked: true };
    }
    break;
  }

  if (sent > 0) {
    logEvent('info', {
      outcome: 'safety_alerts_sent',
      count: sent,
      plan: planTier,
      severities: selected.slice(0, sent).map((alert) => alert.severity).join(','),
    });
  }

  return { sent, alertIds, blocked: false };
};
