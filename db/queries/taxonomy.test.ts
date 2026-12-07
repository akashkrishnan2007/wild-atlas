import { describe, expect, it } from 'vitest';
import { CORRIDORS, type Corridor } from '@/lib/taxonomy';
import { countCorridorPoints } from './taxonomy';

const COIMBATORE = { lon: 76.9558, lat: 11.0168 };
const VALPARAI = { lon: 76.9608, lat: 10.3269 };
const TOPSLIP = { lon: 76.8588, lat: 10.4281 };
const ANAIKATTI = { lon: 76.7833, lat: 11.0833 };
const CHENNAI = { lon: 80.2707, lat: 13.0827 };

describe('countCorridorPoints', () => {
  it('counts the real corpus against the three corridor envelopes', () => {
    const counts = countCorridorPoints([
      COIMBATORE,
      VALPARAI,
      TOPSLIP,
      ANAIKATTI,
      CHENNAI,
    ]);

    expect(counts['coimbatore-valparai']).toBe(2);
    expect(counts['coimbatore-anaikatti']).toBe(2);
    expect(counts['coimbatore-topslip']).toBe(2);
  });

  it('ignores non-finite coordinates instead of poisoning the count', () => {
    const counts = countCorridorPoints([
      VALPARAI,
      { lon: Number.NaN, lat: 10.3 },
      { lon: 76.9, lat: Number.POSITIVE_INFINITY },
    ]);

    expect(counts['coimbatore-valparai']).toBe(1);
    expect(Object.values(counts).every(Number.isFinite)).toBe(true);
  });

  it('returns a zero for every corridor when the corpus is empty', () => {
    const counts = countCorridorPoints([]);
    expect(Object.keys(counts).sort()).toEqual(CORRIDORS.map((c) => c.slug).sort());
    expect(Object.values(counts).every((value) => value === 0)).toBe(true);
  });

  it('supports a custom corridor without touching the database', () => {
    const custom: Corridor = {
      slug: 'test-box',
      label: { en: 'Test', ta: 'சோதனை' },
      originTown: 'coimbatore',
      bbox: [76.9, 10.3, 77.0, 10.4],
    };

    const counts = countCorridorPoints(
      [VALPARAI, TOPSLIP, { lon: 76.95, lat: 10.35 }],
      [custom],
    );

    expect(counts).toEqual({ 'test-box': 2 });
  });
});
