import { runApi } from '@/lib/api/errors';
import { CACHE_CONTROL, jsonResponse } from '@/lib/api/respond';
import { haversineMeters } from '@/lib/geo';
import { geocodePlaceLabel } from '@/lib/media/geocode';

export const runtime = 'nodejs';

type GeocodeHit = {
  lat: number;
  lon: number;
  display_name: string;
  provider: 'catalog' | 'nominatim' | 'open_meteo';
};

type OpenMeteoEntry = {
  name?: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
};

const DEFAULT_NEAR = { lat: 11.0168, lon: 76.9558 };

const parseNumber = (value: string | null): number | null => {
  if (value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Reads the search centre either from explicit lat/lon params or from the
 * Nominatim-style viewbox the map already sends. Falls back to Coimbatore so
 * older callers keep working.
 */
const readViewport = (url: URL): { near: { lat: number; lon: number }; radiusM: number } => {
  const lat = parseNumber(url.searchParams.get('lat'));
  const lon = parseNumber(url.searchParams.get('lon'));
  const radiusParam = parseNumber(url.searchParams.get('radiusM'));

  const hasExplicitPoint =
    lat !== null && lon !== null && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  let near = hasExplicitPoint ? { lat, lon } : { ...DEFAULT_NEAR };
  const viewbox = url.searchParams.get('viewbox');
  let radiusM =
    radiusParam !== null && radiusParam > 0
      ? radiusParam
      : hasExplicitPoint || viewbox
        ? 15_000
        : 50_000;

  if (viewbox) {
    const [left, top, right, bottom] = viewbox.split(',').map((part) => Number(part));
    if ([left, top, right, bottom].every((part) => Number.isFinite(part))) {
      if (lat === null || lon === null) {
        near = { lat: (top + bottom) / 2, lon: (left + right) / 2 };
      }
      const heightM = Math.abs(top - bottom) * 111_320;
      const widthM =
        Math.abs(right - left) *
        111_320 *
        Math.max(0.2, Math.cos((near.lat * Math.PI) / 180));
      radiusM = Math.max(radiusM, Math.max(heightM, widthM) / 2);
    }
  }

  return {
    near,
    radiusM: Math.min(Math.max(radiusM, 1_000), 50_000),
  };
};

/** Removes the country suffix the browser appends before querying. */
const cleanLabel = (query: string): string =>
  query
    .replace(/,?\s*(?:Tamil\s*Nadu\s*,\s*)?India\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Keyless city/town geocoder used when the local catalog and Nominatim cannot
 * resolve a label. It only covers populated places, which is enough for the
 * "Coimbatore"-style labels that social captions most often mention.
 */
async function lookupOpenMeteo(
  label: string,
  near: { lat: number; lon: number },
  radiusM: number,
): Promise<GeocodeHit[]> {
  try {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', label);
    url.searchParams.set('count', '5');
    url.searchParams.set('language', 'en');
    url.searchParams.set('format', 'json');

    const response = await fetch(url, {
      headers: {
        accept: 'application/json',
        'user-agent': 'WildAtlas/1.0 (+https://travelseek.pages.dev)',
      },
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    });
    if (!response.ok) return [];

    const payload = (await response.json()) as { results?: OpenMeteoEntry[] };
    const maxDistance = Math.max(radiusM * 4, 60_000);

    return (payload.results ?? [])
      .filter(
        (entry): entry is OpenMeteoEntry & { latitude: number; longitude: number } =>
          typeof entry.latitude === 'number' &&
          Number.isFinite(entry.latitude) &&
          typeof entry.longitude === 'number' &&
          Number.isFinite(entry.longitude),
      )
      .filter((entry) => !entry.country_code || entry.country_code === 'IN')
      .filter(
        (entry) =>
          haversineMeters(near, { lat: entry.latitude, lon: entry.longitude }) <= maxDistance,
      )
      .map((entry) => ({
        lat: entry.latitude,
        lon: entry.longitude,
        display_name: [entry.name, entry.admin1, entry.country].filter(Boolean).join(', '),
        provider: 'open_meteo' as const,
      }))
      .slice(0, 3);
  } catch {
    return [];
  }
}

export async function GET(request: Request): Promise<Response> {
  return runApi('GET /api/geocode', request, async () => {
    const url = new URL(request.url);
    const query = url.searchParams.get('q')?.trim();
    if (!query) {
      return jsonResponse(
        { error: { message: 'Missing required query parameter: q' } },
        { status: 400, cache: CACHE_CONTROL.noStore },
      );
    }

    const label = cleanLabel(query);
    if (label.length < 2) {
      return jsonResponse({ results: [] }, { cache: CACHE_CONTROL.noStore });
    }

    const { near, radiusM } = readViewport(url);
    const local = await geocodePlaceLabel(label, near, radiusM);
    if (local) {
      return jsonResponse(
        {
          results: [
            {
              lat: local.lat,
              lon: local.lon,
              display_name: local.displayName ?? label,
              provider: local.provider,
            },
          ],
        },
        { cache: CACHE_CONTROL.publicRead },
      );
    }

    const fallback = await lookupOpenMeteo(label, near, radiusM);
    return jsonResponse(
      { results: fallback },
      { cache: fallback.length > 0 ? CACHE_CONTROL.publicRead : CACHE_CONTROL.noStore },
    );
  });
}
