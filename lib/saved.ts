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

function readAll(): SavedPlaceEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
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
    thumbnailUrl: place.thumbnailUrl ?? null,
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
