import { LAST_MILE_META, type Language, type LastMileSurface } from '@/lib/taxonomy';
import type { Localized } from '@/lib/types';

/**
 * Access reality is the single source of truth for gate windows, permits and
 * last-mile warnings. It is intentionally pure so the website, the share card
 * and the Telegram bot all say exactly the same thing.
 *
 * This module never guesses: if a gate window is missing it returns `null`
 * instead of inventing hours.
 */

export type AccessWindowLike = {
  opens?: string | null;
  closes?: string | null;
  closedDays?: string | null;
  permitRequired?: boolean | null;
  permitNote?: Localized | null;
  nightDrivingBanned?: boolean | null;
};

export type LastMileLike = {
  surface?: LastMileSurface | string | null;
  km?: number | null;
  minutes?: number | null;
  note?: Localized | null;
};

export type GateState = 'OPEN' | 'BEFORE_OPEN' | 'CLOSED' | 'UNKNOWN';

export type GateCountdown = {
  state: GateState;
  /** Minutes until the relevant transition, or null when unknown. */
  minutes: number | null;
  opens: string | null;
  closes: string | null;
};

export type LocalizedLine = { en: string; ta: string };

export type AccessReality = {
  gate: GateCountdown;
  gateLine: LocalizedLine | null;
  hazards: LocalizedLine;
  line: LocalizedLine;
  summary: LocalizedLine;
};

const DAY_MINUTES = 24 * 60;

const timeFormatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string): Intl.DateTimeFormat => {
  const cached = timeFormatters.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  timeFormatters.set(timeZone, formatter);
  return formatter;
};

/** Parses `06:00` into minutes from midnight. `24:00` becomes 1440. */
export const parseClockMinutes = (value?: string | null): number | null => {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return null;
  if (hours === 24 && minutes !== 0) return null;
  return hours * 60 + minutes;
};

/** Minutes from midnight in the supplied IANA time zone. */
export const clockMinutesInZone = (now: Date, timeZone = 'Asia/Kolkata'): number => {
  try {
    const parts = formatterFor(timeZone).formatToParts(now);
    const rawHour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0');
    const hour = rawHour === 24 ? 0 : rawHour;
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
      return now.getHours() * 60 + now.getMinutes();
    }
    return hour * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
};

/**
 * Computes the gate state and the minutes until the next transition. The
 * calculation handles same-day windows, overnight windows and windows with
 * only one published boundary.
 */
export const gateCountdown = (
  window: Pick<AccessWindowLike, 'opens' | 'closes'>,
  now: Date = new Date(),
  timeZone = 'Asia/Kolkata',
): GateCountdown => {
  const opens = parseClockMinutes(window.opens);
  const closes = parseClockMinutes(window.closes);
  const opensLabel = window.opens ?? null;
  const closesLabel = window.closes ?? null;

  if (opens === null && closes === null) {
    return { state: 'UNKNOWN', minutes: null, opens: opensLabel, closes: closesLabel };
  }

  const nowMinutes = clockMinutesInZone(now, timeZone);

  if (opens !== null && closes !== null) {
    if (opens === closes) {
      return { state: 'OPEN', minutes: null, opens: opensLabel, closes: closesLabel };
    }

    if (closes > opens) {
      if (nowMinutes < opens) {
        return {
          state: 'BEFORE_OPEN',
          minutes: opens - nowMinutes,
          opens: opensLabel,
          closes: closesLabel,
        };
      }
      if (nowMinutes < closes) {
        return {
          state: 'OPEN',
          minutes: closes - nowMinutes,
          opens: opensLabel,
          closes: closesLabel,
        };
      }
      return {
        state: 'CLOSED',
        minutes: DAY_MINUTES - nowMinutes + opens,
        opens: opensLabel,
        closes: closesLabel,
      };
    }

    // Window crosses midnight (for example 18:00–02:00).
    if (nowMinutes >= opens || nowMinutes < closes) {
      const remaining =
        nowMinutes >= opens ? DAY_MINUTES - nowMinutes + closes : closes - nowMinutes;
      return {
        state: 'OPEN',
        minutes: remaining,
        opens: opensLabel,
        closes: closesLabel,
      };
    }
    return {
      state: 'CLOSED',
      minutes: opens - nowMinutes,
      opens: opensLabel,
      closes: closesLabel,
    };
  }

  if (closes !== null) {
    if (nowMinutes < closes) {
      return {
        state: 'OPEN',
        minutes: closes - nowMinutes,
        opens: opensLabel,
        closes: closesLabel,
      };
    }
    return { state: 'CLOSED', minutes: null, opens: opensLabel, closes: closesLabel };
  }

  // Only an opening time is published. We can say "opens in ..." but not when
  // it closes, so the minutes field stays null once open.
  const open = opens as number;
  if (nowMinutes < open) {
    return {
      state: 'BEFORE_OPEN',
      minutes: open - nowMinutes,
      opens: opensLabel,
      closes: closesLabel,
    };
  }
  return { state: 'OPEN', minutes: null, opens: opensLabel, closes: closesLabel };
};

export const formatDuration = (minutes: number): LocalizedLine => {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const remainder = safe % 60;
  if (hours <= 0) {
    return {
      en: `${remainder} min`,
      ta: `${remainder} நிமிடம்`,
    };
  }
  if (remainder === 0) {
    return { en: `${hours} h`, ta: `${hours} மணி` };
  }
  return {
    en: `${hours} h ${remainder} min`,
    ta: `${hours} மணி ${remainder} நிமிடம்`,
  };
};

export const gateLine = (gate: GateCountdown): LocalizedLine | null => {
  if (gate.state === 'UNKNOWN') return null;
  const duration = gate.minutes !== null ? formatDuration(gate.minutes) : null;

  if (gate.state === 'OPEN') {
    if (duration && gate.closes) {
      return {
        en: `Gate closes in ${duration.en} (${gate.closes})`,
        ta: `சாவடி மூட இன்னும் ${duration.ta} உள்ளது (${gate.closes})`,
      };
    }
    if (gate.closes) {
      return {
        en: `Gate open until ${gate.closes}`,
        ta: `சாவடி ${gate.closes} வரை திறந்திருக்கும்`,
      };
    }
    return { en: 'Gate open now', ta: 'சாவடி இப்போது திறந்திருக்கும்' };
  }

  if (gate.state === 'BEFORE_OPEN') {
    if (duration && gate.opens) {
      return {
        en: `Gate opens in ${duration.en} (${gate.opens})`,
        ta: `சாவடி திறக்க இன்னும் ${duration.ta} உள்ளது (${gate.opens})`,
      };
    }
    return gate.opens
      ? { en: `Gate opens at ${gate.opens}`, ta: `சாவடி ${gate.opens} மணிக்குத் திறக்கும்` }
      : null;
  }

  // CLOSED
  if (gate.opens && duration) {
    return {
      en: `Gate closed; opens in ${duration.en} (${gate.opens})`,
      ta: `சாவடி மூடியுள்ளது; திறக்க இன்னும் ${duration.ta} உள்ளது (${gate.opens})`,
    };
  }
  if (gate.opens) {
    return {
      en: `Gate closed; next opening ${gate.opens}`,
      ta: `சாவடி மூடியுள்ளது; அடுத்த திறப்பு ${gate.opens}`,
    };
  }
  return { en: 'Gate closed now', ta: 'சாவடி இப்போது மூடியுள்ளது' };
};

const staticGateLine = (window: AccessWindowLike): LocalizedLine | null => {
  if (!window.opens && !window.closes) return null;
  if (window.opens && window.closes) {
    return {
      en: `Gate ${window.opens}–${window.closes}`,
      ta: `சாவடி ${window.opens}–${window.closes}`,
    };
  }
  if (window.opens) {
    return { en: `Gate opens ${window.opens}`, ta: `சாவடி ${window.opens} மணிக்குத் திறக்கும்` };
  }
  return { en: `Gate closes ${window.closes}`, ta: `சாவடி ${window.closes} மணிக்கு மூடப்படும்` };
};

const surfaceCopy = (
  surface: string | null | undefined,
): { en: string; ta: string; rough: boolean } | null => {
  if (!surface) return null;
  const meta = LAST_MILE_META[surface as LastMileSurface];
  if (!meta) return null;
  const rough = surface === 'JEEP' || surface === 'GRAVEL';
  return {
    en: meta.en.toLowerCase(),
    ta: meta.ta,
    rough,
  };
};

/** Permit, last-mile and night-driving warnings, without the gate window. */
export const accessHazards = (input: {
  window?: AccessWindowLike | null;
  lastMile?: LastMileLike | null;
}): LocalizedLine => {
  const partsEn: string[] = [];
  const partsTa: string[] = [];
  const window = input.window ?? null;
  const lastMile = input.lastMile ?? null;

  if (window?.permitRequired) {
    partsEn.push('permit at the checkpost');
    partsTa.push('சாவடியில் அனுமதி');
  }

  if (lastMile) {
    const surface = surfaceCopy(lastMile.surface);
    const km = typeof lastMile.km === 'number' ? lastMile.km : null;
    const minutes = typeof lastMile.minutes === 'number' ? lastMile.minutes : null;
    if (km !== null || surface || minutes !== null) {
      const kmEn = km !== null ? `${km} km` : null;
      const kmTa = km !== null ? `${km} கி.மீ` : null;
      const surfaceEn = surface ? `${surface.rough ? 'rough ' : ''}${surface.en}` : null;
      const surfaceTa = surface?.ta ?? null;
      const minutesEn = minutes !== null ? `(${minutes} min)` : null;
      const minutesTa = minutes !== null ? `(${minutes} நிமிடம்)` : null;

      const bodyEn = [kmEn, surfaceEn].filter(Boolean).join(' ');
      const bodyTa = [kmTa, surfaceTa].filter(Boolean).join(' ');
      if (bodyEn) {
        partsEn.push(`last ${bodyEn}${minutesEn ? ` ${minutesEn}` : ''}`.replace('last last', 'last'));
      }
      if (bodyTa) {
        partsTa.push(`கடைசி ${bodyTa}${minutesTa ? ` ${minutesTa}` : ''}`);
      }
    } else if (lastMile.note?.en || lastMile.note?.ta) {
      if (lastMile.note.en) partsEn.push(lastMile.note.en);
      if (lastMile.note.ta) partsTa.push(lastMile.note.ta);
    }
  }

  if (window?.nightDrivingBanned) {
    partsEn.push('no night driving');
    partsTa.push('இரவு ஓட்டம் தடை');
  }

  return {
    en: partsEn.join(' · '),
    ta: partsTa.join(' · '),
  };
};

/**
 * Full access reality at a point in time. `line` includes the live gate
 * countdown; `summary` always uses the published window so it can be printed
 * on a share card without going stale.
 */
export const accessReality = (
  input: {
    window?: AccessWindowLike | null;
    lastMile?: LastMileLike | null;
  },
  now: Date = new Date(),
  timeZone = 'Asia/Kolkata',
): AccessReality => {
  const gate = gateCountdown(input.window ?? {}, now, timeZone);
  const liveGate = gateLine(gate);
  const hazards = accessHazards(input);
  const summaryGate = staticGateLine(input.window ?? {});

  const join = (gatePart: LocalizedLine | null): LocalizedLine => {
    const en = [gatePart?.en, hazards.en].filter(Boolean).join(' · ');
    const ta = [gatePart?.ta, hazards.ta].filter(Boolean).join(' · ');
    return { en, ta };
  };

  const line = join(liveGate);
  return {
    gate,
    gateLine: liveGate,
    hazards,
    line,
    summary: join(summaryGate),
  };
};

/** One compact access-reality line for cards and captions. */
export const accessSummary = (
  input: {
    window?: AccessWindowLike | null;
    lastMile?: LastMileLike | null;
  },
  language: Language = 'en',
): string => accessReality(input).summary[language];

/** Formats a distance for arrival copy: `400 m`, `1.2 km`. */
export const formatDistanceM = (distanceM: number, language: Language = 'en'): string => {
  const safe = Math.max(0, distanceM);
  if (safe < 1_000) {
    const rounded = Math.round(safe / 10) * 10;
    return language === 'ta' ? `${rounded} மீ` : `${rounded} m`;
  }
  const km = safe / 1000;
  const value = km >= 10 ? Math.round(km).toString() : km.toFixed(1);
  return language === 'ta' ? `${value} கி.மீ` : `${value} km`;
};
