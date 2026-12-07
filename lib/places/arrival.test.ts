import { describe, expect, it } from 'vitest';
import {
  ARRIVAL_COOLDOWN_MS,
  ARRIVAL_STORAGE_PREFIX,
  arrivalCooldownKey,
  readArrivalCooldown,
  shouldTriggerArrival,
  splitArrivalPosts,
  writeArrivalCooldown,
} from './arrival';

const memoryStorage = () => {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    dump: () => map,
  };
};

const NOW = Date.parse('2026-12-07T10:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

describe('arrival cooldown storage', () => {
  it('uses a namespaced key per place', () => {
    expect(arrivalCooldownKey('siruvani-falls')).toBe(
      `${ARRIVAL_STORAGE_PREFIX}siruvani-falls`,
    );
  });

  it('returns an active cooldown timestamp', () => {
    const storage = memoryStorage();
    writeArrivalCooldown(storage, 'siruvani-falls', NOW - 60_000);
    expect(readArrivalCooldown(storage, 'siruvani-falls', NOW)).toBe(NOW - 60_000);
  });

  it('expires after six hours', () => {
    const storage = memoryStorage();
    writeArrivalCooldown(storage, 'siruvani-falls', NOW - ARRIVAL_COOLDOWN_MS + 1);
    expect(readArrivalCooldown(storage, 'siruvani-falls', NOW)).not.toBeNull();
    writeArrivalCooldown(storage, 'siruvani-falls', NOW - ARRIVAL_COOLDOWN_MS);
    expect(readArrivalCooldown(storage, 'siruvani-falls', NOW)).toBeNull();
  });

  it('treats corrupt, future or missing values as no cooldown', () => {
    const storage = memoryStorage();
    storage.setItem(arrivalCooldownKey('a'), 'not-a-number');
    storage.setItem(arrivalCooldownKey('b'), String(NOW + 60_000));
    expect(readArrivalCooldown(storage, 'a', NOW)).toBeNull();
    expect(readArrivalCooldown(storage, 'b', NOW)).toBeNull();
    expect(readArrivalCooldown(storage, 'c', NOW)).toBeNull();
    expect(readArrivalCooldown(null, 'a', NOW)).toBeNull();
  });

  it('survives a storage implementation that throws', () => {
    const hostile = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(readArrivalCooldown(hostile, 'a', NOW)).toBeNull();
    expect(() => writeArrivalCooldown(hostile, 'a', NOW)).not.toThrow();
  });
});

describe('shouldTriggerArrival', () => {
  it('fires inside 750 m with no cooldown', () => {
    expect(shouldTriggerArrival({ distanceM: 0, cooldownAt: null })).toBe(true);
    expect(shouldTriggerArrival({ distanceM: 750, cooldownAt: null })).toBe(true);
  });

  it('does not fire outside the radius, without a fix, or during cooldown', () => {
    expect(shouldTriggerArrival({ distanceM: 751, cooldownAt: null })).toBe(false);
    expect(shouldTriggerArrival({ distanceM: null, cooldownAt: null })).toBe(false);
    expect(shouldTriggerArrival({ distanceM: Number.NaN, cooldownAt: null })).toBe(false);
    expect(shouldTriggerArrival({ distanceM: 100, cooldownAt: NOW })).toBe(false);
  });
});

describe('splitArrivalPosts', () => {
  it('keeps the newest three posts from the last seven days', () => {
    const posts = [
      { id: 'old', postedAt: daysAgo(30) },
      { id: 'newest', postedAt: daysAgo(1) },
      { id: 'middle', postedAt: daysAgo(4) },
      { id: 'edge', postedAt: daysAgo(6.9) },
      { id: 'second', postedAt: daysAgo(2) },
    ];
    const { recent, older } = splitArrivalPosts(posts, NOW);
    expect(recent.map((post) => post.id)).toEqual(['newest', 'second', 'middle']);
    expect(older.map((post) => post.id)).toEqual(['old', 'edge']);
  });

  it('never counts undated, invalid or future posts as recent', () => {
    const posts = [
      { id: 'undated', postedAt: null },
      { id: 'invalid', postedAt: 'soon' },
      { id: 'future', postedAt: new Date(NOW + 60_000).toISOString() },
      { id: 'today', postedAt: new Date(NOW).toISOString() },
    ];
    const { recent } = splitArrivalPosts(posts, NOW);
    expect(recent.map((post) => post.id)).toEqual(['today']);
  });

  it('returns empty lists for an empty feed', () => {
    expect(splitArrivalPosts([], NOW)).toEqual({ recent: [], older: [] });
  });
});
