import type { AccessStatus, Facet } from '@/lib/taxonomy';
import type { Localized, PlaceCard } from '@/lib/types';

/**
 * Device-local saved places stored strictly in client localStorage.
 * Coordinates are never persisted.
 */
export type SavedPlaceEntry = {
  slug: string;
  name: Localized;
  summary?: Localized;
  facets?: Facet[];
  accessStatus?: AccessStatus;
  accessPointLabel?: Localized;
  lastVerifiedAt?: string;
  thumbnailUrl?: string | null;
  distanceText?: string | null;
  savedAt: string;
};

const STORAGE_KEY = 'wild-atlas-saved-places';

/**
 * Older seed content used reserved `.example` image URLs. Drop those (and any
 * other non-http values) so a stale saved entry cannot trigger CSP errors or
 * broken thumbnails.
 */
function safeThumbnailUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, 'https://wild-atlas.local');
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.hostname.endsWith('.example') || url.hostname.endsWith('.invalid')) return null;
    return value;
  } catch {
    return null;
  }
}

function readAll(): SavedPlaceEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as SavedPlaceEntry[]).map((item) => ({
      ...item,
      thumbnailUrl: safeThumbnailUrl(item.thumbnailUrl),
    }));
  } catch {
    return [];
  }
}

function writeAll(items: SavedPlaceEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('wild-atlas-saved-change'));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getSavedPlaces(): SavedPlaceEntry[] {
  return readAll();
}

export function isPlaceSaved(slug: string): boolean {
  return readAll().some((item) => item.slug === slug);
}

export function savePlace(place: Omit<SavedPlaceEntry, 'savedAt'> | PlaceCard): SavedPlaceEntry[] {
  const current = readAll();
  if (current.some((item) => item.slug === place.slug)) {
    return current;
  }
  const distanceText =
    'distance' in place && place.distance
      ? place.distance.kind === 'ROAD'
        ? `${place.distance.fromTown} · ${place.distance.roadKm} km · ${place.distance.driveMinutes} min`
        : place.distance.kind === 'CROW'
          ? `${(place.distance.crowM / 1000).toFixed(1)} km`
          : null
      : 'distanceText' in place
        ? place.distanceText ?? null
        : null;

  const entry: SavedPlaceEntry = {
    slug: place.slug,
    name: place.name,
    summary: place.summary,
    facets: place.facets,
    accessStatus: place.accessStatus,
    accessPointLabel: place.accessPointLabel,
    lastVerifiedAt: place.lastVerifiedAt,
    thumbnailUrl: safeThumbnailUrl(place.thumbnailUrl),
    distanceText,
    savedAt: new Date().toISOString(),
  };

  const next = [entry, ...current];
  writeAll(next);
  return next;
}

export function removeSavedPlace(slug: string): SavedPlaceEntry[] {
  const next = readAll().filter((item) => item.slug !== slug);
  writeAll(next);
  return next;
}

export function toggleSavedPlace(
  place: Omit<SavedPlaceEntry, 'savedAt'> | PlaceCard,
): { saved: boolean; items: SavedPlaceEntry[] } {
  if (isPlaceSaved(place.slug)) {
    return { saved: false, items: removeSavedPlace(place.slug) };
  }
  return { saved: true, items: savePlace(place) };
}
