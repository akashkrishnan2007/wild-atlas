import type { Dossier } from '@/lib/types';
import type { PackManifest } from '@/lib/trip/manifest';

export type CachedCorridorPack = {
  corridor: string;
  tripId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  syncedAt: string;
  bytes: number;
  manifest: PackManifest;
  dossiers: Record<string, Dossier>;
  /** True when the service worker cached the dossier pages for a cold start. */
  offlineReady?: boolean;
};

const PACKS_KEY = 'wild-atlas-offline-packs';

function readPackMap(): Record<string, CachedCorridorPack> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PACKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePackMap(map: Record<string, CachedCorridorPack>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PACKS_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent('wild-atlas-packs-change'));
  } catch {
    // Surface storage quota errors if thrown during explicit download
    throw new Error('Not enough space. Free 50 MB and retry.');
  }
}

export function getCachedPacks(): Record<string, CachedCorridorPack> {
  return readPackMap();
}

export function getCachedPack(corridor: string): CachedCorridorPack | null {
  return readPackMap()[corridor] ?? null;
}

export function isSlugInAnyPack(slug: string): boolean {
  const packs = readPackMap();
  return Object.values(packs).some(
    (pack) => pack.manifest.places.includes(slug) || slug in pack.dossiers,
  );
}

export function getCachedDossier(slug: string): { dossier: Dossier; syncedAt: string; corridor: string } | null {
  const packs = readPackMap();
  for (const pack of Object.values(packs)) {
    if (pack.dossiers[slug]) {
      return { dossier: pack.dossiers[slug], syncedAt: pack.syncedAt, corridor: pack.corridor };
    }
  }
  return null;
}

export function saveCachedPack(pack: CachedCorridorPack): void {
  const map = readPackMap();
  map[pack.corridor] = pack;
  writePackMap(map);
}

export function removeCachedPack(corridor: string): void {
  const map = readPackMap();
  delete map[corridor];
  writePackMap(map);
}
