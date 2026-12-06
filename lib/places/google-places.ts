/**
 * Google Places API (New v1) integration.
 * Requires: GOOGLE_PLACES_API_KEY in env with Places API (New) enabled.
 */

import { env } from '@/lib/env';
import { haversineMeters } from '@/lib/geo';
import { isTourismGooglePlace, isTourismQuery } from '@/lib/search/tourism';
import type { Facet } from '@/lib/taxonomy';
import type { PlaceCard } from '@/lib/types';

const PLACES_V1_BASE = 'https://places.googleapis.com/v1';

const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.location',
  'places.types',
  'places.rating',
  'places.userRatingCount',
  'places.photos',
  'places.regularOpeningHours',
].join(',');

const DETAIL_FIELD_MASK = [
  'id',
  'displayName',
  'formattedAddress',
  'shortFormattedAddress',
  'location',
  'types',
  'rating',
  'userRatingCount',
  'photos',
  'regularOpeningHours',
  'websiteUri',
].join(',');

const getApiKey = (): string => env.GOOGLE_PLACES_API_KEY;

export interface GooglePlace {
  place_id: string;
  name: string;
  formatted_address: string;
  geometry: {
    location: { lat: number; lng: number };
    viewport?: {
      northeast: { lat: number; lng: number };
      southwest: { lat: number; lng: number };
    };
  };
  types: string[];
  rating?: number;
  user_ratings_total?: number;
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
    html_attributions: string[];
  }>;
  price_level?: number;
  opening_hours?: {
    open_now: boolean;
    weekday_text?: string[];
  };
  vicinity?: string;
  website?: string;
}

type PlacesV1Place = {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  photos?: Array<{
    name?: string;
    widthPx?: number;
    heightPx?: number;
    authorAttributions?: Array<{ displayName?: string }>;
  }>;
  regularOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
  };
  websiteUri?: string;
};

const VALID_V1_NEARBY_TYPES = new Set([
  'tourist_attraction',
  'national_park',
  'park',
  'museum',
  'hiking_area',
  'campground',
  'hindu_temple',
]);

const normalizePlace = (raw: PlacesV1Place): GooglePlace | null => {
  if (!raw.id || typeof raw.location?.latitude !== 'number' || typeof raw.location?.longitude !== 'number') {
    return null;
  }

  return {
    place_id: raw.id,
    name: raw.displayName?.text ?? 'Unknown place',
    formatted_address: raw.formattedAddress ?? raw.shortFormattedAddress ?? '',
    vicinity: raw.shortFormattedAddress ?? raw.formattedAddress ?? '',
    geometry: {
      location: {
        lat: raw.location.latitude,
        lng: raw.location.longitude,
      },
    },
    types: raw.types ?? [],
    rating: raw.rating,
    user_ratings_total: raw.userRatingCount,
    photos: (raw.photos ?? [])
      .filter((p): p is { name: string; widthPx?: number; heightPx?: number } => Boolean(p.name))
      .map((p) => ({
        photo_reference: p.name,
        height: p.heightPx ?? 800,
        width: p.widthPx ?? 800,
        html_attributions: [],
      })),
    opening_hours: raw.regularOpeningHours
      ? {
          open_now: Boolean(raw.regularOpeningHours.openNow),
          weekday_text: raw.regularOpeningHours.weekdayDescriptions,
        }
      : undefined,
    website: raw.websiteUri,
  };
};

export interface PlacePhotoOptions {
  maxwidth?: number;
  maxheight?: number;
}

/**
 * Search places near a location using Google Places API (New).
 */
export async function searchPlacesNearby(
  lat: number,
  lng: number,
  radius: number = 15000,
  type?: string,
  keyword?: string,
  rankPreference: 'DISTANCE' | 'POPULARITY' = 'POPULARITY',
): Promise<GooglePlace[]> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return [];
  }

  if (keyword?.trim()) {
    return searchPlacesByText(keyword.trim(), { lat, lng }, radius);
  }

  const mappedType =
    type && VALID_V1_NEARBY_TYPES.has(type)
      ? [type]
      : ['tourist_attraction', 'museum', 'national_park', 'hiking_area'];
  const clampedRadius = Math.min(Math.max(radius, 500), 50000);

  try {
    const response = await fetch(`${PLACES_V1_BASE}/places:searchNearby`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify({
        includedTypes: mappedType,
        maxResultCount: 20,
        rankPreference,
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: clampedRadius,
          },
        },
      }),
      cache: 'no-store',
    });

    const data = (await response.json()) as { places?: PlacesV1Place[]; error?: { message?: string } };
    if (!response.ok || data.error) {
      console.error('Google Places (New) nearby error:', data.error?.message ?? response.status);
      return [];
    }

    const normalized = (data.places ?? [])
      .map(normalizePlace)
      .filter((p): p is GooglePlace => p !== null && isTourismGooglePlace(p));

    return normalized;
  } catch (error) {
    console.error('Places nearby search failed:', error);
    return [];
  }
}

/**
 * Search places by text query (ideal for Instagram/YouTube mentioned locations or destination searches).
 */
export async function searchPlacesByText(
  textQuery: string,
  center?: { lat: number; lng: number } | null,
  radius: number = 50000,
): Promise<GooglePlace[]> {
  const apiKey = getApiKey();
  if (!apiKey || !textQuery.trim()) return [];
  if (!isTourismQuery(textQuery).allowed) return [];

  const clampedRadius = Math.min(Math.max(radius, 500), 50000);
  const tourismQuery = /tourist|attraction|waterfall|temple|heritage|park|hill|dam/i.test(textQuery)
    ? textQuery
    : `${textQuery} tourist attraction`;

  try {
    const payload: Record<string, unknown> = {
      textQuery: tourismQuery,
      maxResultCount: 15,
    };
    if (center) {
      payload.locationBias = {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: clampedRadius,
        },
      };
    }
    const response = await fetch(`${PLACES_V1_BASE}/places:searchText`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = (await response.json()) as { places?: PlacesV1Place[]; error?: { message?: string } };
    if (!response.ok || data.error) {
      console.error('Google Places (New) text search error:', data.error?.message ?? response.status);
      return [];
    }

    return (data.places ?? [])
      .map(normalizePlace)
      .filter((p): p is GooglePlace => p !== null && isTourismGooglePlace(p));
  } catch (error) {
    console.error('Places text search failed:', error);
    return [];
  }
}

/**
 * Resolves a destination name or link landmark using Google Places Text Search first.
 */
export async function geocodePlaceWithGoogleFirst(
  query: string,
): Promise<{ name: string; lat: number; lon: number; place: GooglePlace } | null> {
  const clean = query.trim();
  if (!clean) return null;
  const apiKey = getApiKey();
  if (!apiKey) return null;

  try {
    const response = await fetch(`${PLACES_V1_BASE}/places:searchText`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery: clean,
        maxResultCount: 5,
      }),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { places?: PlacesV1Place[] };
    const first = (data.places ?? []).map(normalizePlace).find((p): p is GooglePlace => p !== null);
    if (!first) return null;
    return {
      name: first.name,
      lat: first.geometry.location.lat,
      lon: first.geometry.location.lng,
      place: first,
    };
  } catch {
    return null;
  }
}

/**
 * Stage 1 crawl: fetches all tourism spots strictly within `radius` around `(lat, lng)`
 * from Google Places across tourism, nature, park, heritage, and temple categories.
 */
export async function crawlGoogleTourismRadius(
  lat: number,
  lng: number,
  radius: number = 5000,
  keyword?: string,
): Promise<GooglePlace[]> {
  const apiKey = getApiKey();
  if (!apiKey) return [];

  const typeBatches = [
    undefined, // defaults to ['tourist_attraction', 'museum', 'national_park', 'hiking_area']
    'park',
    'hindu_temple',
  ];

  const [nearbyBatches, keywordMatches] = await Promise.all([
    Promise.all(
      typeBatches.map((t) => searchPlacesNearby(lat, lng, radius, t, undefined, 'DISTANCE').catch(() => [])),
    ),
    keyword?.trim()
      ? searchPlacesByText(keyword.trim(), { lat, lng }, radius).catch(() => [])
      : Promise.resolve([]),
  ]);

  const seen = new Set<string>();
  const out: GooglePlace[] = [];
  for (const list of [...nearbyBatches, keywordMatches]) {
    for (const p of list) {
      if (seen.has(p.place_id)) continue;
      const distM = haversineMeters(
        { lat, lon: lng },
        { lat: p.geometry.location.lat, lon: p.geometry.location.lng },
      );
      if (distM > radius) continue;
      seen.add(p.place_id);
      out.push(p);
    }
  }
  return out;
}

/**
 * Get place details by place ID via Places API (New).
 */
export async function getPlaceDetails(placeId: string): Promise<GooglePlace | null> {
  const apiKey = getApiKey();
  if (!apiKey || !placeId) return null;

  try {
    const response = await fetch(`${PLACES_V1_BASE}/places/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': DETAIL_FIELD_MASK,
      },
      cache: 'no-store',
    });
    const data = (await response.json()) as PlacesV1Place & { error?: { message?: string } };
    if (!response.ok || data.error) {
      return null;
    }
    return normalizePlace(data);
  } catch (error) {
    console.error('Place details failed:', error);
    return null;
  }
}

/**
 * Returns an internal proxy URL so GOOGLE_PLACES_API_KEY is never sent to browser clients.
 */
export function getPhotoUrl(photoReference: string, options: PlacePhotoOptions = {}): string {
  if (!photoReference || !getApiKey()) return '';
  const width = options.maxwidth ?? 800;
  return `/api/places/photo?ref=${encodeURIComponent(photoReference)}&maxwidth=${width}`;
}

export function getPlacePhotoUrls(place: GooglePlace, maxPhotos: number = 3): string[] {
  if (!place.photos || place.photos.length === 0) return [];

  return place.photos
    .slice(0, maxPhotos)
    .map((photo) => getPhotoUrl(photo.photo_reference, { maxwidth: 800 }));
}

/**
 * Discover popular and scenic places across Coimbatore & Western Ghats perimeter.
 */
export async function getTrendingPlacesInRegion(): Promise<GooglePlace[]> {
  const hubs = [
    { lat: 11.0168, lng: 76.9558, types: ['tourist_attraction', 'park', 'museum'] },
    { lat: 10.6609, lng: 77.0048, types: ['tourist_attraction', 'national_park'] },
    { lat: 10.327, lng: 76.951, types: ['tourist_attraction', 'hiking_area'] },
  ];

  const allPlaces: GooglePlace[] = [];

  for (const hub of hubs) {
    for (const type of hub.types) {
      const places = await searchPlacesNearby(hub.lat, hub.lng, 25000, type);
      allPlaces.push(...places);
    }
  }

  const unique = new Map<string, GooglePlace>();
  for (const place of allPlaces) {
    if (
      !unique.has(place.place_id) ||
      (place.user_ratings_total || 0) > (unique.get(place.place_id)!.user_ratings_total || 0)
    ) {
      unique.set(place.place_id, place);
    }
  }

  return Array.from(unique.values())
    .filter((p) => (p.rating || 0) >= 3.8 && (p.user_ratings_total || 0) >= 20)
    .sort((a, b) => {
      const scoreA = (a.rating || 0) * Math.log10((a.user_ratings_total || 1) + 1);
      const scoreB = (b.rating || 0) * Math.log10((b.user_ratings_total || 1) + 1);
      return scoreB - scoreA;
    })
    .slice(0, 20);
}

export function mapGoogleTypesToFacets(types: string[], name = ''): Facet[] {
  const joined = `${types.join(' ')} ${name}`.toLowerCase();
  const facets: Facet[] = [];
  if (/(water|river|dam|lake|reservoir|falls)/.test(joined)) facets.push('WATER');
  if (/(temple|church|mosque|ashram|shrine|kovil)/.test(joined)) facets.push('SACRED');
  if (/(museum|fort|palace|heritage)/.test(joined)) facets.push('HERITAGE');
  if (/(park|forest|wildlife|sanctuary|botanical|hill|view|peak|valley|ghat|trek|hik)/.test(joined)) {
    facets.push('NATURE');
  }
  if (/(mall|race_course|urban|amusement|science)/.test(joined)) facets.push('URBAN');
  if (facets.length === 0) facets.push('NATURE');
  return Array.from(new Set(facets)).slice(0, 3);
}

export function toNearbyPlaceCard(
  place: GooglePlace,
  origin?: { lat: number; lon: number },
): PlaceCard {
  const point = { lat: place.geometry.location.lat, lon: place.geometry.location.lng };
  const crowM = origin ? Math.round(haversineMeters(origin, point)) : null;
  const photos = getPlacePhotoUrls(place, 1);
  const summaryParts: string[] = [];
  if (place.rating) {
    summaryParts.push(`Rated ${place.rating.toFixed(1)} (${place.user_ratings_total ?? 0} reviews)`);
  }
  if (place.vicinity || place.formatted_address) {
    summaryParts.push(place.vicinity || place.formatted_address);
  }
  const summaryText = summaryParts.join(' · ') || 'Google Places nearby landmark';

  return {
    slug: `google-${place.place_id}`,
    name: { en: place.name, ta: place.name },
    summary: { en: summaryText, ta: summaryText },
    facets: mapGoogleTypesToFacets(place.types, place.name),
    accessStatus: place.opening_hours?.open_now === false ? 'SEASONAL' : 'OPEN',
    accessPoint: point,
    accessPointLabel: {
      en: place.vicinity || place.formatted_address || 'Coimbatore sector',
      ta: place.vicinity || place.formatted_address || 'கோயம்புத்தூர் பகுதி',
    },
    lastVerifiedAt: new Date().toISOString().slice(0, 10),
    thumbnailUrl: photos[0] ?? null,
    distance: crowM !== null ? { kind: 'CROW', crowM } : null,
  };
}

export function googlePlaceToPlaceCard(place: GooglePlace): {
  slug: string;
  name: { en: string; ta: string };
  summary: { en: string; ta: string };
  accessPoint: { lat: number; lon: number };
  googlePlaceId: string;
  photos: string[];
  rating?: number;
  reviewCount?: number;
} {
  return {
    slug: `google-${place.place_id}`,
    name: { en: place.name, ta: place.name },
    summary: {
      en: place.vicinity || place.formatted_address || '',
      ta: place.vicinity || place.formatted_address || '',
    },
    accessPoint: {
      lat: place.geometry.location.lat,
      lon: place.geometry.location.lng,
    },
    googlePlaceId: place.place_id,
    photos: getPlacePhotoUrls(place),
    rating: place.rating,
    reviewCount: place.user_ratings_total,
  };
}
