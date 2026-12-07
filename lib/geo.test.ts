import { describe, expect, it } from 'vitest';
import {
  haversineMeters,
  inRegion,
  metresToKm,
  pointInPolygon,
  secondsToMinutes,
} from './geo';

const COIMBATORE = { lat: 11.0168, lon: 76.9558 };
const CHENNAI = { lat: 13.0827, lon: 80.2707 };
const VALPARAI = { lat: 10.3269, lon: 76.9608 };
const TOPSLIP = { lat: 10.4281, lon: 76.8588 };
const ANAIKATTI = { lat: 11.0833, lon: 76.7833 };

describe('region guard', () => {
  it('accepts the Coimbatore core and the 60 km hill corridor', () => {
    expect(inRegion(COIMBATORE.lat, COIMBATORE.lon)).toBe(true);
    expect(inRegion(VALPARAI.lat, VALPARAI.lon)).toBe(true);
    expect(inRegion(TOPSLIP.lat, TOPSLIP.lon)).toBe(true);
    expect(inRegion(ANAIKATTI.lat, ANAIKATTI.lon)).toBe(true);
  });

  it('rejects a destination outside the Western Ghats perimeter', () => {
    expect(inRegion(CHENNAI.lat, CHENNAI.lon)).toBe(false);
  });

  it('uses an explicit bbox without applying the regional polygon', () => {
    const bbox = { minLon: 76, minLat: 10, maxLon: 78, maxLat: 12 };
    expect(inRegion(CHENNAI.lat, CHENNAI.lon, bbox)).toBe(false);
    expect(inRegion(COIMBATORE.lat, COIMBATORE.lon, bbox)).toBe(true);
  });

  it('handles a simple square polygon', () => {
    const square: Array<[number, number]> = [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ];
    expect(pointInPolygon(1, 1, square)).toBe(true);
    expect(pointInPolygon(3, 1, square)).toBe(false);
  });
});

describe('distance helpers', () => {
  it('measures a known long-distance pair within a sane range', () => {
    const km = haversineMeters(COIMBATORE, CHENNAI) / 1000;
    expect(km).toBeGreaterThan(420);
    expect(km).toBeLessThan(440);
  });

  it('rounds metres and seconds consistently', () => {
    expect(metresToKm(34_000)).toBe(34);
    expect(metresToKm(34_049)).toBe(34);
    expect(metresToKm(34_050)).toBe(34.1);
    expect(secondsToMinutes(4_801)).toBe(81);
    expect(secondsToMinutes(0)).toBe(0);
  });
});
