/**
 * Pure helpers for the place-page arrival watch.
 *
 * The browser panel owns geolocation, but the decisions that matter — when the
 * card may fire, how long the cooldown lasts, and which posts count as “this
 * week” — live here so they can be tested without a browser.
 */

export const ARRIVAL_TRIGGER_RADIUS_M = 750;
export const ARRIVAL_COOLDOWN_MS = 6 * 60 * 60 * 1000;
export const ARRIVAL_RECENT_MS = 7 * 24 * 60 * 60 * 1000;
export const ARRIVAL_STORAGE_PREFIX = 'wildatlas:arrival:';

/** The minimal storage surface, so tests can pass an in-memory map. */
export type ArrivalStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export const arrivalCooldownKey = (slug: string): string =>
  `${ARRIVAL_STORAGE_PREFIX}${slug}`;

/**
 * Returns the timestamp of a still-active arrival card, or null. Corrupt,
 * missing or future-dated values are treated as “no cooldown”.
 */
export const readArrivalCooldown = (
  storage: ArrivalStorage | null | undefined,
  slug: string,
  now: number = Date.now(),
): number | null => {
  if (!storage) return null;
  try {
    const raw = storage.getItem(arrivalCooldownKey(slug));
    const value = raw ? Number(raw) : NaN;
    if (!Number.isFinite(value) || value <= 0 || value > now) return null;
    return now - value < ARRIVAL_COOLDOWN_MS ? value : null;
  } catch {
    return null;
  }
};

export const writeArrivalCooldown = (
  storage: ArrivalStorage | null | undefined,
  slug: string,
  at: number = Date.now(),
): void => {
  if (!storage) return;
  try {
    storage.setItem(arrivalCooldownKey(slug), String(at));
  } catch {
    // Private browsing may reject storage; the alert still fires once.
  }
};

export type ArrivalTriggerInput = {
  distanceM: number | null;
  cooldownAt: number | null;
  radiusM?: number;
};

/** True only when the user is inside the radius and not in a cooldown. */
export const shouldTriggerArrival = ({
  distanceM,
  cooldownAt,
  radiusM = ARRIVAL_TRIGGER_RADIUS_M,
}: ArrivalTriggerInput): boolean => {
  if (cooldownAt !== null) return false;
  if (distanceM === null || !Number.isFinite(distanceM)) return false;
  return distanceM <= radiusM;
};

type TimestampedPost = { postedAt: string | null };

export type RecentPosts<T extends TimestampedPost> = {
  recent: T[];
  older: T[];
};

/**
 * Splits posts into the last seven days (newest first, capped) and the
 * remainder (capped). Undated posts never count as recent.
 */
export const splitArrivalPosts = <T extends TimestampedPost>(
  posts: T[],
  now: number = Date.now(),
  recentLimit = 3,
  olderLimit = 2,
): RecentPosts<T> => {
  const dated = posts
    .map((post) => ({ post, time: post.postedAt ? Date.parse(post.postedAt) : NaN }))
    .filter((entry) => Number.isFinite(entry.time));

  const recent = dated
    .filter((entry) => now - entry.time <= ARRIVAL_RECENT_MS && entry.time <= now)
    .sort((a, b) => b.time - a.time)
    .slice(0, recentLimit)
    .map((entry) => entry.post);

  const recentSet = new Set(recent);
  const older = posts.filter((post) => !recentSet.has(post)).slice(0, olderLimit);

  return { recent, older };
};
