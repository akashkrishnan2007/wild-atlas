import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  sourcesMatchingName,
  sourcesNear,
} from './registry';

describe('official source registry', () => {
  it('has unique ids, https URLs and at least two identity markers', () => {
    const ids = new Set<string>();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      expect(source.url.startsWith('https://')).toBe(true);
      expect(source.expectedMarkers.length).toBeGreaterThanOrEqual(2);
      expect(source.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('finds a district page by coordinates', () => {
    const near = sourcesNear(10.9481, 76.7012, 5);
    expect(near.map((source) => source.id)).toContain('cbe-kovai-kutralam');
    expect(near[0]?.distanceKm).toBeLessThan(1);
  });

  it('does not attach a distant district page to an unrelated pin', () => {
    const near = sourcesNear(11.0168, 76.9558, 5);
    expect(near.map((source) => source.id)).not.toContain('cbe-kovai-kutralam');
  });

  it('matches names only on meaningful tokens', () => {
    expect(sourcesMatchingName('Siruvani Waterfalls').map((s) => s.id)).toContain(
      'cbe-places-of-interest',
    );
    expect(sourcesMatchingName('Kovai Kutralam').map((s) => s.id)).toContain(
      'cbe-kovai-kutralam',
    );
    expect(sourcesMatchingName('Random Cafe')).toEqual([]);
  });
});
