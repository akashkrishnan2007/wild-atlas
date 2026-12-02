export const IST_TIMEZONE = 'Asia/Kolkata';
export const DAY_MS = 86_400_000;

export const toDateOnly = (value: Date | string | null | undefined): string | null => {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
};

export const toIsoTimestamp = (value: Date | string | null | undefined): string | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export const nowIso = (): string => new Date().toISOString();

export const addMinutes = (date: Date, minutes: number): Date =>
  new Date(date.getTime() + minutes * 60_000);

export const addHours = (date: Date, hours: number): Date =>
  new Date(date.getTime() + hours * 3_600_000);

export const addDays = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * DAY_MS);

/** Whole calendar days between a YYYY-MM-DD date and today (UTC). */
export const daysSince = (dateOnly: string, now: Date = new Date()): number => {
  const then = Date.parse(`${dateOnly.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(then)) return Number.POSITIVE_INFINITY;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((today - then) / DAY_MS);
};

export const isStale = (
  computedAt: string | Date | null | undefined,
  maxAgeDays = 120,
  now: Date = new Date(),
): boolean => {
  if (!computedAt) return true;
  const date = computedAt instanceof Date ? computedAt : new Date(computedAt);
  if (Number.isNaN(date.getTime())) return true;
  return (now.getTime() - date.getTime()) / DAY_MS > maxAgeDays;
};

export const zonedParts = (
  at: Date,
  tz: string,
): { year: number; month: number; day: number; hour: number; minute: number } => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter
      .formatToParts(at)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<string, number>;

  return {
    year: parts.year ?? at.getUTCFullYear(),
    month: parts.month ?? at.getUTCMonth() + 1,
    day: parts.day ?? at.getUTCDate(),
    hour: parts.hour === 24 ? 0 : (parts.hour ?? at.getUTCHours()),
    minute: parts.minute ?? at.getUTCMinutes(),
  };
};

export const monthInTz = (at: Date, tz: string): number => zonedParts(at, tz).month;

export const hourInTz = (at: Date, tz: string): number => zonedParts(at, tz).hour;

/** Parses "HH:MM" or "HH:MM:SS" to minutes since midnight. */
export const parseHhMm = (value: string | null | undefined): number | null => {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
};

export const isWithinQuietHours = (
  nowMinutes: number,
  start: string | null | undefined,
  end: string | null | undefined,
): boolean => {
  const quietStart = parseHhMm(start);
  const quietEnd = parseHhMm(end);
  if (quietStart == null || quietEnd == null || quietStart === quietEnd) return false;
  if (quietStart < quietEnd) return nowMinutes >= quietStart && nowMinutes < quietEnd;
  return nowMinutes >= quietStart || nowMinutes < quietEnd;
};

export const minutesSince = (date: Date | string | null | undefined, now = new Date()): number => {
  if (!date) return Number.POSITIVE_INFINITY;
  const then = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(then.getTime())) return Number.POSITIVE_INFINITY;
  return (now.getTime() - then.getTime()) / 60_000;
};
