import { isWithinQuietHours, minutesSince, zonedParts } from '@/lib/dates';

export type BudgetReason =
  | 'ALLOWED'
  | 'NOTIFICATIONS_OFF'
  | 'QUIET_HOURS'
  | 'PAUSED'
  | 'HOME_RADIUS_WITHOUT_TRIP'
  | 'DAILY_LIMIT'
  | 'BATCH_DEFER'
  | 'PLACE_SUPPRESSED'
  | 'OUTSIDE_RADIUS'
  | 'NOT_RECOMMENDABLE';

export type BudgetInput = {
  notificationsEnabled: boolean;
  quietStart: string | null;
  quietEnd: string | null;
  pausedUntil: string | null;
  hasActiveTrip: boolean;
  homeDistanceM: number | null;
  sentToday: number;
  lastSentAt: string | null;
  placeLastSentAt: string | null;
  distanceM: number;
  radiusM: number;
  recommendable: boolean;
  now?: Date;
  timezone?: string;
};

export type BudgetDecision = {
  allowed: boolean;
  reason: BudgetReason;
  deferUntil?: string;
};

const HOME_RADIUS_M = 15_000;
const DAILY_LIMIT = 3;
const BATCH_MINUTES = 30;
const PLACE_SUPPRESSION_DAYS = 7;

export const evaluateBudget = (input: BudgetInput): BudgetDecision => {
  if (!input.notificationsEnabled) {
    return { allowed: false, reason: 'NOTIFICATIONS_OFF' };
  }

  const now = input.now ?? new Date();
  const tz = input.timezone ?? 'Asia/Kolkata';
  const parts = zonedParts(now, tz);
  const nowMinutes = parts.hour * 60 + parts.minute;
  if (isWithinQuietHours(nowMinutes, input.quietStart, input.quietEnd)) {
    return { allowed: false, reason: 'QUIET_HOURS' };
  }

  if (input.pausedUntil) {
    const paused = Date.parse(input.pausedUntil);
    if (Number.isFinite(paused) && paused > now.getTime()) {
      return { allowed: false, reason: 'PAUSED' };
    }
  }

  if (
    !input.hasActiveTrip &&
    input.homeDistanceM !== null &&
    input.homeDistanceM < HOME_RADIUS_M
  ) {
    return { allowed: false, reason: 'HOME_RADIUS_WITHOUT_TRIP' };
  }

  if (input.sentToday >= DAILY_LIMIT) {
    return { allowed: false, reason: 'DAILY_LIMIT' };
  }

  if (input.lastSentAt) {
    const elapsed = minutesSince(input.lastSentAt, now);
    if (elapsed < BATCH_MINUTES) {
      const last = Date.parse(input.lastSentAt);
      return {
        allowed: false,
        reason: 'BATCH_DEFER',
        deferUntil: Number.isFinite(last)
          ? new Date(last + BATCH_MINUTES * 60_000).toISOString()
          : undefined,
      };
    }
  }

  if (input.placeLastSentAt) {
    const last = Date.parse(input.placeLastSentAt);
    if (Number.isFinite(last) && now.getTime() - last < PLACE_SUPPRESSION_DAYS * 86_400_000) {
      return { allowed: false, reason: 'PLACE_SUPPRESSED' };
    }
  }

  if (input.distanceM > input.radiusM) {
    return { allowed: false, reason: 'OUTSIDE_RADIUS' };
  }

  if (!input.recommendable) {
    return { allowed: false, reason: 'NOT_RECOMMENDABLE' };
  }

  return { allowed: true, reason: 'ALLOWED' };
};

export const BUDGET_LIMITS = {
  homeRadiusM: HOME_RADIUS_M,
  dailyLimit: DAILY_LIMIT,
  batchMinutes: BATCH_MINUTES,
  placeSuppressionDays: PLACE_SUPPRESSION_DAYS,
} as const;
