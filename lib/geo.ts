import { env } from './env';

export type Bbox = { minLon: number; minLat: number; maxLon: number; maxLat: number };
export type LonLat = { lon: number; lat: number };
export type Point = [number, number];

export const DEFAULT_REGION_BBOX: Bbox = {
  minLon: 75.8,
  minLat: 10.2,
  maxLon: 77.8,
  maxLat: 11.8,
};

export const parseRegionBbox = (raw: string): Bbox => {
  const parts = raw.split(',').map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
    return DEFAULT_REGION_BBOX;
  }
  const [minLon, minLat, maxLon, maxLat] = parts;
  return { minLon, minLat, maxLon, maxLat };
};

export const REGION_BBOX = parseRegionBbox(env.REGION_BBOX);

/**
 * Coarse 60 km survey perimeter polygon around Coimbatore district and the
 * adjacent Western Ghats hills (Mettupalayam, Siruvani, Pollachi, Valparai, Topslip).
 */
export const COIMBATORE_60KM_RING: Point[] = [
  [76.42, 11.48],
  [76.95, 11.62],
  [77.48, 11.48],
  [77.62, 11.0],
  [77.45, 10.45],
  [77.1, 10.22],
  [76.68, 10.28],
  [76.48, 10.82],
  [76.42, 11.48],
];

export const COIMBATORE_REGION_GEOJSON = {
  type: 'Polygon' as const,
  coordinates: [COIMBATORE_60KM_RING],
};

export const pointInPolygon = (lon: number, lat: number, ring: Point[] = COIMBATORE_60KM_RING): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
};

export const inRegion = (lat: number, lon: number, bbox: Bbox = REGION_BBOX): boolean => {
  const inBox = lat >= bbox.minLat && lat <= bbox.maxLat && lon >= bbox.minLon && lon <= bbox.maxLon;
  if (!inBox) return false;
  if (bbox === REGION_BBOX) {
    return pointInPolygon(lon, lat, COIMBATORE_60KM_RING);
  }
  return true;
};

export const parseBbox = (raw: string | null | undefined): Bbox | null => {
  if (!raw) return null;
  const parts = raw.split(',').map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return null;
  const [minLon, minLat, maxLon, maxLat] = parts;
  if (minLon >= maxLon || minLat >= maxLat) return null;
  if (minLon < -180 || maxLon > 180 || minLat < -90 || maxLat > 90) return null;
  return { minLon, minLat, maxLon, maxLat };
};

export const bboxContains = (bbox: Bbox, lon: number, lat: number): boolean =>
  lon >= bbox.minLon && lon <= bbox.maxLon && lat >= bbox.minLat && lat <= bbox.maxLat;

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance in metres. */
export const haversineMeters = (a: LonLat, b: LonLat): number => {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** Metres -> one-decimal kilometres (34 000 m -> 34.0). */
export const metresToKm = (metres: number): number => Math.round(metres / 100) / 10;

/** Seconds -> whole minutes rounded up (4 801 s -> 81). */
export const secondsToMinutes = (seconds: number): number => Math.ceil(seconds / 60);

export const distanceBand = (metres: number): string => {
  const km = metres / 1000;
  if (km < 5) return '0-5';
  if (km < 10) return '5-10';
  if (km < 15) return '10-15';
  if (km < 25) return '15-25';
  return '25+';
};

export type GeoJsonPolygon = { type: 'Polygon'; coordinates: Point[][] };

/**
 * Andrew's monotone chain. Returns null for fewer than three points or for
 * collinear points, because a degenerate hull is not a useful map decoration.
 */
export const convexHull = (points: LonLat[]): GeoJsonPolygon | null => {
  if (points.length < 3) return null;

  const sorted: Point[] = points
    .map((p) => [p.lon, p.lat] as Point)
    .sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));

  const cross = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: Point[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) {
      lower.pop();
    }
    lower.push(point);
  }

  const upper: Point[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const point = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) {
      upper.pop();
    }
    upper.push(point);
  }

  lower.pop();
  upper.pop();
  const ring = [...lower, ...upper];
  if (ring.length < 3) return null;
  ring.push(ring[0]);

  return { type: 'Polygon', coordinates: [ring] };
};

const GEOHASH_ALPHABET = '0123456789bcdefghjkmnpqrstuvwxyz';

/** Standard geohash encoding. Used only to key the server-side route cache. */
export const encodeGeohash = (lat: number, lon: number, precision = 7): string => {
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let hash = '';
  let bit = 0;
  let current = 0;
  let even = true;

  while (hash.length < precision) {
    if (even) {
      const mid = (lonMin + lonMax) / 2;
      if (lon >= mid) {
        current = (current << 1) + 1;
        lonMin = mid;
      } else {
        current <<= 1;
        lonMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        current = (current << 1) + 1;
        latMin = mid;
      } else {
        current <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    bit += 1;
    if (bit === 5) {
      hash += GEOHASH_ALPHABET[current];
      bit = 0;
      current = 0;
    }
  }
  return hash;
};

/** Returns the centre of a geohash cell. Used for the coarse home-radius gate. */
export const decodeGeohash = (hash: string): LonLat | null => {
  if (!hash) return null;
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let even = true;

  for (const character of hash.toLowerCase()) {
    const index = GEOHASH_ALPHABET.indexOf(character);
    if (index < 0) return null;
    for (let mask = 16; mask > 0; mask >>= 1) {
      const bit = (index & mask) !== 0;
      if (even) {
        const mid = (lonMin + lonMax) / 2;
        if (bit) lonMin = mid;
        else lonMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (bit) latMin = mid;
        else latMax = mid;
      }
      even = !even;
    }
  }

  return { lon: (lonMin + lonMax) / 2, lat: (latMin + latMax) / 2 };
};

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const round = (value: number, decimals = 0): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};
