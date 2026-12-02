import { z } from 'zod';
import { FACETS, type Facet } from '@/lib/taxonomy';
import { parseBbox, type Bbox } from '@/lib/geo';
import { badRequest } from './errors';

export const WITHIN_VALUES = [30, 60, 90, 120] as const;
export type WithinMinutes = (typeof WITHIN_VALUES)[number];

export const RADIUS_VALUES = [5_000, 10_000, 15_000, 25_000] as const;
export type RadiusM = (typeof RADIUS_VALUES)[number];

export const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits and hyphens.');

export const isFacet = (value: string): value is Facet =>
  (FACETS as readonly string[]).includes(value);

/** Parses `?facets=WATER,NATURE`; unknown values are a 400, not silently dropped. */
export const parseFacets = (raw: string | null): Facet[] => {
  if (!raw) return [];
  const values = raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (values.length > 7) {
    throw badRequest('No more than 7 facets may be requested.', [
      { path: 'facets', message: 'Too many facets.' },
    ]);
  }
  const out: Facet[] = [];
  for (const value of values) {
    if (!isFacet(value)) {
      throw badRequest(`Unknown facet '${value}'.`, [
        { path: 'facets', message: `Unknown facet '${value}'.` },
      ]);
    }
    if (!out.includes(value)) out.push(value);
  }
  return out;
};

export const parseWithin = (raw: string | null, fallback?: WithinMinutes): WithinMinutes | null => {
  if (raw == null || raw === '') return fallback ?? null;
  const value = Number(raw);
  if (!(WITHIN_VALUES as readonly number[]).includes(value)) {
    throw badRequest("Query parameter 'within' must be one of 30, 60, 90, 120.", [
      { path: 'within', message: 'Invalid enum value.' },
    ]);
  }
  return value as WithinMinutes;
};

export const parseRadius = (raw: string | null, fallback: RadiusM = 10_000): RadiusM => {
  if (raw == null || raw === '') return fallback;
  const value = Number(raw);
  if (!(RADIUS_VALUES as readonly number[]).includes(value)) {
    throw badRequest('Query parameter must be one of 5000, 10000, 15000, 25000.', [
      { path: 'radiusM', message: 'Invalid enum value.' },
    ]);
  }
  return value as RadiusM;
};

export const parseLimit = (
  raw: string | null,
  fallback = 200,
): { limit: number; clamped: boolean } => {
  if (raw == null || raw === '') return { limit: fallback, clamped: false };
  if (!/^\d+$/.test(raw)) {
    throw badRequest("Query parameter 'limit' must be an integer.", [
      { path: 'limit', message: 'Expected an integer.' },
    ]);
  }
  const value = Number(raw);
  if (value < 1) {
    throw badRequest("Query parameter 'limit' must be at least 1.", [
      { path: 'limit', message: 'Expected at least 1.' },
    ]);
  }
  return { limit: Math.min(200, value), clamped: value > 200 };
};

export const parseBboxParam = (raw: string | null): Bbox | null => {
  if (!raw) return null;
  const bbox = parseBbox(raw);
  if (!bbox) {
    throw badRequest("Query parameter 'bbox' must be minLon,minLat,maxLon,maxLat.", [
      { path: 'bbox', message: 'Invalid bounding box.' },
    ]);
  }
  return bbox;
};

export const parseEligible = (raw: string | null): boolean => {
  if (raw == null || raw === '') return true;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw badRequest("Query parameter 'eligible' must be true or false.", [
    { path: 'eligible', message: 'Expected true or false.' },
  ]);
};

export const parseUuidParam = (value: string): string => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw badRequest('The identifier must be a UUID.', [
      { path: 'tripId', message: 'Invalid UUID.' },
    ]);
  }
  return value;
};

export const bboxTuple = (bbox: Bbox): [number, number, number, number] => [
  bbox.minLon,
  bbox.minLat,
  bbox.maxLon,
  bbox.maxLat,
];
