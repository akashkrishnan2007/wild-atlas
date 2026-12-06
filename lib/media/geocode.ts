import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { toRows } from '@/db/queries/util';
import { env } from '@/lib/env';
import { haversineMeters } from '@/lib/geo';
import { normalizePlaceKey, normalizeName } from './normalize';
import type { LatLon } from './types';

export interface GeocodeResult {
  lat: number;
  lon: number;
  displayName: string | null;
  provider: 'catalog' | 'nominatim';
  confidence: number;
}

export interface ReverseGeocodeResult {
  lat: number;
  lon: number;
  locality: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  country: string | null;
  displayName: string | null;
  address: Record<string, unknown>;
}

const memory = new Map<string, GeocodeResult | null>();
const reverseMemory = new Map<string, ReverseGeocodeResult | null>();

const cacheKeyForLabel = (label: string, near: LatLon, radiusM: number): string => {
  const normalized = normalizePlaceKey(label) || normalizeName(label);
  return `${normalized}|${near.lat.toFixed(2)}|${near.lon.toFixed(2)}|${Math.round(radiusM / 1000)}`;
};

/** Nominatim requires at most one request per second. */
let nominatimChain: Promise<unknown> = Promise.resolve();
const scheduleNominatim = <T>(task: () => Promise<T>): Promise<T> => {
  const run = nominatimChain.then(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1_050));
    return task();
  });
  nominatimChain = run.catch(() => undefined);
  return run;
};

const nominatimHeaders = {
  accept: 'application/json',
  'user-agent': env.NOMINATIM_USER_AGENT,
};

/**
 * Nominatim (and the public mirrors) can temporarily block an IP with a
 * non-standard status such as 629. Keep the fallback fast for the rest of the
 * session instead of retrying the same blocked host for every social label.
 */
const NOMINATIM_BACKOFF_MS = 10 * 60_000;
let nominatimBlockedUntil = 0;
const isNominatimBlocked = (): boolean => Date.now() < nominatimBlockedUntil;
const blockNominatim = (): void => {
  nominatimBlockedUntil = Date.now() + NOMINATIM_BACKOFF_MS;
};

const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

type CatalogRow = {
  name_en: string;
  name_ta: string;
  slug: string;
  lat: unknown;
  lon: unknown;
  score: unknown;
  distance_m: unknown;
};

/**
 * Looks for the label in the reviewed place catalog first. This is the website's
 * existing important-place data, not a hardcoded discovery list.
 */
async function lookupCatalog(label: string, near: LatLon, radiusM: number): Promise<GeocodeResult | null> {
  const normalized = normalizePlaceKey(label) || normalizeName(label);
  if (!normalized) return null;
  const maxDistance = Math.max(radiusM * 1.8, 20_000);

  try {
    const result = await db.execute(sql`
      SELECT
        p.name_en, p.name_ta, p.slug,
        ST_Y(p.access_point::geometry) AS lat,
        ST_X(p.access_point::geometry) AS lon,
        similarity(lower(p.name_en), ${normalized}) AS score,
        ST_Distance(
          p.access_point,
          ST_SetSRID(ST_MakePoint(${near.lon}, ${near.lat}), 4326)::geography
        ) AS distance_m
      FROM place p
      WHERE ST_DWithin(
        p.access_point,
        ST_SetSRID(ST_MakePoint(${near.lon}, ${near.lat}), 4326)::geography,
        ${maxDistance}
      )
      AND (
        similarity(lower(p.name_en), ${normalized}) > 0.32
        OR lower(p.name_en) LIKE ${`%${normalized}%`}
        OR EXISTS (
          SELECT 1 FROM unnest(p.name_variants) AS variant
          WHERE similarity(lower(variant), ${normalized}) > 0.45
        )
      )
      ORDER BY score DESC, distance_m ASC
      LIMIT 1
    `);

    const rows = toRows<CatalogRow>(result);
    const row = rows[0];
    if (!row) return null;
    const lat = toNumber(row.lat);
    const lon = toNumber(row.lon);
    const score = toNumber(row.score) ?? 0;
    const distanceM = toNumber(row.distance_m) ?? 0;
    if (lat === null || lon === null) return null;
    if (distanceM > maxDistance) return null;
    return {
      lat,
      lon,
      displayName: row.name_en,
      provider: 'catalog',
      confidence: Math.min(0.95, Math.max(0.4, score)),
    };
  } catch {
    return null;
  }
}

/**
 * Falls back to the reviewed town catalog. Social captions often mention a
 * base town ("Pollachi", "Mettupalayam") rather than a reviewed place.
 */
async function lookupTown(label: string, near: LatLon, radiusM: number): Promise<GeocodeResult | null> {
  const normalized = normalizePlaceKey(label) || normalizeName(label);
  if (!normalized) return null;
  const maxDistance = Math.max(radiusM * 2.5, 30_000);

  try {
    const result = await db.execute(sql`
      SELECT
        t.name_en, t.name_ta, t.slug,
        ST_Y(t.location::geometry) AS lat,
        ST_X(t.location::geometry) AS lon,
        GREATEST(
          similarity(lower(t.name_en), ${normalized}),
          similarity(lower(t.name_ta), ${normalized})
        ) AS score,
        ST_Distance(
          t.location,
          ST_SetSRID(ST_MakePoint(${near.lon}, ${near.lat}), 4326)::geography
        ) AS distance_m
      FROM town t
      WHERE ST_DWithin(
        t.location,
        ST_SetSRID(ST_MakePoint(${near.lon}, ${near.lat}), 4326)::geography,
        ${maxDistance}
      )
      AND (
        lower(t.name_en) = ${normalized}
        OR lower(t.name_en) LIKE ${`%${normalized}%`}
        OR similarity(lower(t.name_en), ${normalized}) > 0.4
      )
      ORDER BY score DESC, distance_m ASC
      LIMIT 1
    `);

    const rows = toRows<CatalogRow>(result);
    const row = rows[0];
    if (!row) return null;
    const lat = toNumber(row.lat);
    const lon = toNumber(row.lon);
    if (lat === null || lon === null) return null;
    return {
      lat,
      lon,
      displayName: row.name_en,
      provider: 'catalog',
      confidence: Math.min(0.9, Math.max(0.5, toNumber(row.score) ?? 0.5)),
    };
  } catch {
    return null;
  }
}

async function readCache(cacheKey: string): Promise<GeocodeResult | null> {
  try {
    const result = await db.execute(sql`
      SELECT lat, lon, display_name, confidence, provider
      FROM geocode_cache
      WHERE cache_key = ${cacheKey}
      LIMIT 1
    `);
    const rows = toRows<{ lat: unknown; lon: unknown; display_name: unknown; confidence: unknown; provider: unknown }>(result);
    const row = rows[0];
    if (!row) return null;
    const lat = toNumber(row.lat);
    const lon = toNumber(row.lon);
    if (lat === null || lon === null) return null;
    return {
      lat,
      lon,
      displayName: row.display_name ? String(row.display_name) : null,
      provider: row.provider === 'catalog' ? 'catalog' : 'nominatim',
      confidence: toNumber(row.confidence) ?? 0.5,
    };
  } catch {
    return null;
  }
}

async function writeCache(cacheKey: string, label: string, result: GeocodeResult, raw?: unknown): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO geocode_cache
        (cache_key, label, lat, lon, display_name, provider, confidence, raw, fetched_at)
      VALUES
        (${cacheKey}, ${label}, ${result.lat}, ${result.lon}, ${result.displayName},
         ${result.provider}, ${result.confidence}, ${JSON.stringify(raw ?? {})}::jsonb, now())
      ON CONFLICT (cache_key) DO UPDATE SET
        lat = EXCLUDED.lat,
        lon = EXCLUDED.lon,
        display_name = EXCLUDED.display_name,
        provider = EXCLUDED.provider,
        confidence = EXCLUDED.confidence,
        raw = EXCLUDED.raw,
        fetched_at = now()
    `);
  } catch {
    // Cache writes are best-effort; discovery still works without the table.
  }
}

interface NominatimEntry {
  lat: string;
  lon: string;
  display_name?: string;
  importance?: number;
  address?: Record<string, unknown>;
}

const viewboxFor = (near: LatLon, radiusM: number): string => {
  const latDelta = (radiusM * 2.2) / 111_320;
  const lonDelta = (radiusM * 2.2) / (111_320 * Math.max(0.2, Math.cos((near.lat * Math.PI) / 180)));
  return [
    (near.lon - lonDelta).toFixed(5),
    (near.lat - latDelta).toFixed(5),
    (near.lon + lonDelta).toFixed(5),
    (near.lat + latDelta).toFixed(5),
  ].join(',');
};

/** Forward geocodes a social location label near the user's search center. */
export async function geocodePlaceLabel(
  label: string,
  near: LatLon,
  radiusM: number,
): Promise<GeocodeResult | null> {
  const cleanLabel = label.trim();
  if (cleanLabel.length < 3) return null;
  const cacheKey = cacheKeyForLabel(cleanLabel, near, radiusM);

  if (memory.has(cacheKey)) return memory.get(cacheKey) ?? null;
  const cached = await readCache(cacheKey);
  if (cached) {
    memory.set(cacheKey, cached);
    return cached;
  }

  const catalog = await lookupCatalog(cleanLabel, near, radiusM);
  if (catalog) {
    memory.set(cacheKey, catalog);
    await writeCache(cacheKey, cleanLabel, catalog, { source: 'catalog' });
    return catalog;
  }

  const town = await lookupTown(cleanLabel, near, radiusM);
  if (town) {
    memory.set(cacheKey, town);
    await writeCache(cacheKey, cleanLabel, town, { source: 'town' });
    return town;
  }

  const search = async (params: URLSearchParams): Promise<NominatimEntry[]> => {
    if (isNominatimBlocked()) return [];
    return scheduleNominatim(async (): Promise<NominatimEntry[]> => {
      try {
        const response = await fetch(`${env.NOMINATIM_URL}/search?${params.toString()}`, {
          headers: nominatimHeaders,
          signal: AbortSignal.timeout(15_000),
          cache: 'no-store',
        });
        if (!response.ok) {
          if (response.status === 403 || response.status === 429 || response.status >= 500) {
            blockNominatim();
          }
          return [];
        }
        return (await response.json()) as NominatimEntry[];
      } catch {
        blockNominatim();
        return [];
      }
    });
  };

  const params = new URLSearchParams({
    q: `${cleanLabel}, India`,
    format: 'jsonv2',
    limit: '5',
    addressdetails: '1',
    countrycodes: 'in',
    viewbox: viewboxFor(near, radiusM),
    bounded: '1',
  });

  let entries = await search(params);

  // A bounded search misses small, locally named spots that OSM indexes
  // without a matching viewbox result. Retry nationally, then keep only
  // candidates that fall inside the requested radius.
  if (entries.length === 0) {
    const national = new URLSearchParams({
      q: `${cleanLabel}, Tamil Nadu, India`,
      format: 'jsonv2',
      limit: '5',
      addressdetails: '1',
      countrycodes: 'in',
    });
    entries = await search(national);
  }

  const maxDistance = radiusM;
  const candidates = entries
    .map((entry) => {
      const lat = toNumber(entry.lat);
      const lon = toNumber(entry.lon);
      if (lat === null || lon === null) return null;
      const distanceM = haversineMeters(near, { lat, lon });
      return { entry, lat, lon, distanceM };
    })
    .filter((entry): entry is { entry: NominatimEntry; lat: number; lon: number; distanceM: number } =>
      Boolean(entry && entry.distanceM <= maxDistance),
    )
    .sort((a, b) => a.distanceM - b.distanceM);

  const best = candidates[0];
  if (!best) {
    memory.set(cacheKey, null);
    return null;
  }

  const result: GeocodeResult = {
    lat: best.lat,
    lon: best.lon,
    displayName: best.entry.display_name ?? cleanLabel,
    provider: 'nominatim',
    confidence: Math.max(0.35, Math.min(0.9, 1 - best.distanceM / (maxDistance * 2))),
  };
  memory.set(cacheKey, result);
  await writeCache(cacheKey, cleanLabel, result, best.entry);
  return result;
}

/** Reverse geocodes the user's chosen point into locality/district terms. */
export async function reverseGeocode(center: LatLon): Promise<ReverseGeocodeResult | null> {
  const key = `${center.lat.toFixed(3)},${center.lon.toFixed(3)}`;
  if (reverseMemory.has(key)) return reverseMemory.get(key) ?? null;

  const params = new URLSearchParams({
    lat: String(center.lat),
    lon: String(center.lon),
    format: 'jsonv2',
    zoom: '12',
    addressdetails: '1',
  });

  if (isNominatimBlocked()) {
    reverseMemory.set(key, null);
    return null;
  }

  const entry = await scheduleNominatim(async (): Promise<NominatimEntry | null> => {
    try {
      const response = await fetch(`${env.NOMINATIM_URL}/reverse?${params.toString()}`, {
        headers: nominatimHeaders,
        signal: AbortSignal.timeout(15_000),
        cache: 'no-store',
      });
      if (!response.ok) {
        if (response.status === 403 || response.status === 429 || response.status >= 500) {
          blockNominatim();
        }
        return null;
      }
      return (await response.json()) as NominatimEntry & { address?: Record<string, unknown> };
    } catch {
      blockNominatim();
      return null;
    }
  });

  if (!entry) {
    reverseMemory.set(key, null);
    return null;
  }

  const address = entry.address ?? {};
  const pick = (...keys: string[]): string | null => {
    for (const key of keys) {
      const value = address[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return null;
  };

  const result: ReverseGeocodeResult = {
    lat: toNumber(entry.lat) ?? center.lat,
    lon: toNumber(entry.lon) ?? center.lon,
    locality: pick('locality', 'suburb', 'village', 'hamlet', 'town', 'city_district'),
    city: pick('city', 'town', 'municipality', 'county'),
    district: pick('state_district', 'county'),
    state: pick('state'),
    country: pick('country'),
    displayName: entry.display_name ?? null,
    address,
  };

  reverseMemory.set(key, result);
  return result;
}
