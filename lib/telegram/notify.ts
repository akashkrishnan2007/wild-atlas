import { randomUUID } from 'node:crypto';
import { ensureHomeGeohash } from '@/db/queries/devices';
import { deactivateChatConnection } from '@/db/queries/location';
import { ensurePreference, getPreferenceForTelegram, recordDigest } from '@/db/queries/preferences';
import {
  getLastNotificationAt,
  getNotificationBudget,
  getNearbyCandidates,
  getRecentlyNotifiedPlaceIds,
  insertNotificationBatch,
} from '@/db/queries/telegram';
import { hasActiveTrip } from '@/db/queries/trips';
import { decodeGeohash, distanceBand, encodeGeohash, haversineMeters, inRegion } from '@/lib/geo';
import { logEvent } from '@/lib/logger';
import { searchPlacesNearby, toNearbyPlaceCard } from '@/lib/places/google-places';
import { getLocationWikipediaHistory } from '@/lib/social/wikipedia';
import type { Facet, Language } from '@/lib/taxonomy';
import { sendMessage } from './api';
import { evaluateBudget, type BudgetReason } from './budget';
import { selectTopCandidates, type RecommendationCandidate } from './recommend';
import { routeDistanceMeters } from './route';
import { renderDigest, type DigestPlace } from './templates';
import { discoverTourismSpotsNearby } from '@/lib/places/web-tourism-discovery';
import type { WebTourismVideoSignal } from '@/lib/places/web-tourism-discovery';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DigestSource = 'TELEGRAM' | 'TELEGRAM_LIVE' | 'PWA';

export type NotifyDigestInput = {
  deviceId: string;
  chatId: string;
  lat: number;
  lon: number;
  source: DigestSource;
  /** True when the user explicitly shared location via Telegram /nearby or attachment. */
  explicitNearby?: boolean;
  /** What triggered this notification */
  trigger?: 'DIGEST' | 'ARRIVAL' | 'SEARCH' | 'RADIUS_EXPAND';
};

export type NotifyDigestResult =
  | { sent: true; placesCount: number; topSlug: string; distanceBand: string }
  | {
      sent: false;
      reason:
        | 'NOTIFICATIONS_OFF'
        | 'OUTSIDE_REGION'
        | 'NO_PLACES'
        | 'QUIET_HOURS'
        | 'PAUSED'
        | 'HOME_AREA'
        | 'DAILY_LIMIT'
        | 'COOLDOWN'
        | 'OUTSIDE_RADIUS'
        | 'SEND_FAILED'
        | 'SEND_SKIPPED';
      language: Language;
      sendReason?: string;
    };

const toIso = (value: Date | string | null): string | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const mapBudgetReason = (
  reason: BudgetReason,
): Extract<NotifyDigestResult, { sent: false }>['reason'] => {
  switch (reason) {
    case 'QUIET_HOURS':
      return 'QUIET_HOURS';
    case 'PAUSED':
      return 'PAUSED';
    case 'HOME_RADIUS_WITHOUT_TRIP':
      return 'HOME_AREA';
    case 'DAILY_LIMIT':
      return 'DAILY_LIMIT';
    case 'BATCH_DEFER':
      return 'COOLDOWN';
    case 'NOTIFICATIONS_OFF':
      return 'NOTIFICATIONS_OFF';
    default:
      return 'OUTSIDE_RADIUS';
  }
};

/**
 * Evaluates arrival proximity candidates, anti-spam budgets, road-route distances, and sends
 * up to 3 nearby recommendations to the user's linked Telegram chat without persisting lat/lon.
 */
export const evaluateAndSendTelegramDigest = async (
  input: NotifyDigestInput,
): Promise<NotifyDigestResult> => {
  await ensurePreference(input.deviceId);
  const preference = await getPreferenceForTelegram(input.deviceId);
  const lang: Language = preference?.language ?? 'ta';

  if (!preference) {
    return { sent: false, reason: 'NOTIFICATIONS_OFF', language: lang };
  }

  // Check trigger-specific preferences
  const trigger = input.trigger ?? (input.explicitNearby ? 'SEARCH' : 'DIGEST');
  if (trigger === 'ARRIVAL' && !preference.notify_on_arrival) {
    return { sent: false, reason: 'NOTIFICATIONS_OFF', language: lang };
  }
  if (trigger === 'SEARCH' && !preference.notify_on_search) {
    return { sent: false, reason: 'NOTIFICATIONS_OFF', language: lang };
  }

  if (!input.explicitNearby && !preference.notifications_enabled) {
    return { sent: false, reason: 'NOTIFICATIONS_OFF', language: lang };
  }

  const homeGeohash5 = await ensureHomeGeohash(input.deviceId, input.lat, input.lon);
  const homeCenter = decodeGeohash(homeGeohash5);
  const homeDistanceM = homeCenter
    ? haversineMeters({ lat: input.lat, lon: input.lon }, homeCenter)
    : null;

  if (!inRegion(input.lat, input.lon)) {
    return { sent: false, reason: 'OUTSIDE_REGION', language: lang };
  }

  const facets = (preference.facets ?? []) as Facet[];
  const candidates = await getNearbyCandidates({
    lat: input.lat,
    lon: input.lon,
    radiusM: preference.radius_m,
    facets,
    timezone: preference.timezone,
    limit: 20,
  });

  const recentlySent = await getRecentlyNotifiedPlaceIds(input.deviceId, 7);
  let eligible: RecommendationCandidate[] = candidates.filter(
    (candidate) => !recentlySent.has(candidate.id),
  );

  if (eligible.length === 0) {
    const gpNearby = await searchPlacesNearby(
      input.lat,
      input.lon,
      preference.radius_m,
      undefined,
      undefined,
      'DISTANCE',
    );
    eligible = gpNearby.slice(0, 8).map((gp) => {
      const card = toNearbyPlaceCard(gp, { lat: input.lat, lon: input.lon });
      const dist = card.distance?.kind === 'CROW' ? card.distance.crowM : 5000;
      return {
        ...card,
        id: gp.place_id,
        distanceM: dist,
        obscurityScore: 0.4,
        narrativeScore: 0.5,
        risingScore: Math.min(1, (gp.rating ?? 4) / 5),
      };
    });
  }

  if (eligible.length === 0) {
    return { sent: false, reason: 'NO_PLACES', language: lang };
  }

  const ranked = selectTopCandidates(
    eligible,
    { facets, radiusM: preference.radius_m },
    3,
  );

  const budget = await getNotificationBudget(input.deviceId);
  const activeTrip = await hasActiveTrip(input.deviceId);

  const winners: Array<(typeof ranked)[number] & { distanceM: number }> = [];
  let firstBlockedReason: BudgetReason = 'OUTSIDE_RADIUS';

  for (const candidate of ranked) {
    const isUuid = UUID_RE.test(candidate.id);
    const routed = isUuid
      ? await routeDistanceMeters({
          originLat: input.lat,
          originLon: input.lon,
          placeId: candidate.id,
          destinationLat: candidate.accessPoint.lat,
          destinationLon: candidate.accessPoint.lon,
        })
      : null;
    const placeLastSentAt = isUuid
      ? await getLastNotificationAt(input.deviceId, candidate.id)
      : null;
    const distanceM = routed ?? candidate.distanceM;

    const decision = evaluateBudget({
      notificationsEnabled: input.explicitNearby ? true : preference.notifications_enabled,
      quietStart: preference.quiet_start,
      quietEnd: preference.quiet_end,
      pausedUntil: toIso(preference.paused_until),
      hasActiveTrip: activeTrip,
      homeDistanceM: input.explicitNearby ? null : homeDistanceM,
      sentToday: budget.sentToday,
      lastSentAt: budget.lastSentAt,
      placeLastSentAt,
      distanceM,
      radiusM: preference.radius_m,
      recommendable: true,
      timezone: preference.timezone,
    });

    if (decision.allowed) {
      winners.push({ ...candidate, distanceM });
    } else if (winners.length === 0) {
      firstBlockedReason = decision.reason;
    }

    if (winners.length >= 3) break;
  }

  if (winners.length === 0) {
    const reason = mapBudgetReason(firstBlockedReason);
    logEvent('info', {
      outcome: 'telegram_budget_blocked',
      kind: input.source,
      reason: firstBlockedReason,
    });
    return { sent: false, reason, language: lang };
  }

  const topWiki = await getLocationWikipediaHistory(winners[0].name.en, winners[0].accessPoint).catch(
    () => null,
  );

  // Fetch social videos for the top winner (cached, best-effort)
  let socialVideos: WebTourismVideoSignal[] = [];
  try {
    const webDiscovery = await discoverTourismSpotsNearby({
      lat: input.lat,
      lon: input.lon,
      radiusM: preference.radius_m,
      facets,
    });
    if (webDiscovery.spots.length > 0) {
      socialVideos = webDiscovery.spots[0].videos ?? [];
    }
  } catch {
    // Ignore errors, social videos are optional
  }

  const digestPlaces: DigestPlace[] = winners.map((winner, idx) => ({
    ...winner,
    distanceBand: distanceBand(winner.distanceM),
    distanceM: winner.distanceM,
    historyNote: idx === 0 ? topWiki?.historyExcerpt ?? topWiki?.summary ?? null : null,
    socialVideos: idx === 0 ? socialVideos : undefined,
  }));
  const { text, keyboard } = renderDigest(digestPlaces, lang);
  const sent = await sendMessage({ chatId: input.chatId, text, replyMarkup: keyboard });

  if (!sent.ok) {
    if (sent.skipped) {
      return { sent: false, reason: 'SEND_SKIPPED', language: lang, sendReason: sent.reason };
    }
    if (sent.blocked) {
      await deactivateChatConnection(input.chatId);
    }
    await insertNotificationBatch({
      deviceId: input.deviceId,
      batchId: randomUUID(),
      places: winners.map((winner) => ({
        placeId: UUID_RE.test(winner.id) ? winner.id : null,
        distanceM: winner.distanceM,
        score: winner.score,
      })),
      status: 'FAILED',
    });
    logEvent('warn', { outcome: 'telegram_send_failed', reason: sent.reason });
    return { sent: false, reason: 'SEND_FAILED', language: lang, sendReason: sent.reason };
  }

  await insertNotificationBatch({
    deviceId: input.deviceId,
    batchId: randomUUID(),
    places: winners.map((winner) => ({
      placeId: UUID_RE.test(winner.id) ? winner.id : null,
      distanceM: winner.distanceM,
      score: winner.score,
    })),
    status: 'SENT',
  });
  await recordDigest(input.deviceId, encodeGeohash(input.lat, input.lon, 5));

  return {
    sent: true,
    placesCount: winners.length,
    topSlug: winners[0].slug,
    distanceBand: digestPlaces[0].distanceBand ?? distanceBand(winners[0].distanceM),
  };
};
