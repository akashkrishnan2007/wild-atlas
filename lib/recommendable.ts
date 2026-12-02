import type { Facet } from './taxonomy';
import { zonedParts } from './dates';
import { publishable, type PublishablePlaceInput, type PublishCheck } from './publishable';

export const MONSOON_MONTHS = [6, 7, 8, 9] as const;
export const NIGHT_START_HOUR = 18;
export const NIGHT_END_HOUR = 6;

export type RecommendablePlaceInput = PublishablePlaceInput & {
  facets: Facet[];
  safetyClass: 'LOW' | 'MODERATE' | 'HAZARDOUS' | 'PROHIBITED';
  nightDrivingBanned: boolean;
};

export type RecommendableInput = {
  place: RecommendablePlaceInput;
  at: Date;
  tz: string;
};

export const isNightHour = (hour: number): boolean =>
  hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;

export const isMonsoonMonth = (month: number): boolean =>
  (MONSOON_MONTHS as readonly number[]).includes(month);

export const inSeason = (
  month: number,
  start: number | null,
  end: number | null,
): boolean => {
  if (start == null || end == null) return false;
  return start <= end ? month >= start && month <= end : month >= start || month <= end;
};

/**
 * TypeScript mirror of `is_recommendable(uuid, timestamptz, text)`.
 * The ordering of checks is not significant; the boolean result is.
 */
export const recommendable = ({ place, at, tz }: RecommendableInput): PublishCheck => {
  const pub = publishable(place);
  if (!pub.ok) return pub;

  const reasons: string[] = [];
  const { hour, month } = zonedParts(at, tz);
  const night = isNightHour(hour);
  const monsoon = isMonsoonMonth(month);

  if (place.accessStatus === 'CLOSED' || place.accessStatus === 'RESTRICTED') {
    reasons.push(`access status ${place.accessStatus} is never recommendable`);
  }

  if (place.accessStatus === 'SEASONAL' && !inSeason(month, place.seasonStartMonth, place.seasonEndMonth)) {
    reasons.push('outside the published season window');
  }

  if (place.safetyClass === 'HAZARDOUS' || place.safetyClass === 'PROHIBITED') {
    reasons.push(`safety class ${place.safetyClass} is never recommendable`);
  }

  if (place.culturalStatus !== 'SECULAR') {
    reasons.push(`cultural status ${place.culturalStatus} is not recommendable`);
  }

  if (night && place.facets.some((facet) => facet === 'WATER' || facet === 'DARK_HISTORY')) {
    reasons.push('night-time water/dark-history candidate');
  }

  if (monsoon && place.facets.includes('WATER')) {
    reasons.push('monsoon water candidate');
  }

  if (night && place.nightDrivingBanned) {
    reasons.push('night driving banned on the access road');
  }

  return reasons.length > 0 ? { ok: false, reasons } : { ok: true };
};
