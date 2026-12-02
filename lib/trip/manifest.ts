import { promises as fs } from 'node:fs';
import path from 'node:path';
import { env } from '@/lib/env';
import type { Localized } from '@/lib/types';

export type PackDossier = {
  slug: string;
  jsonUrl: string;
  pageUrl: string;
  bytes: number;
  sha256: string;
};

export type PackManifest = {
  version: string;
  corridor: string;
  generatedAt: string;
  region: { bbox: [number, number, number, number] };
  dossiers: PackDossier[];
  tiles: {
    url: string;
    maxZoom: number;
    bytes: number;
    sha256: string;
  };
  matrix: {
    url: string;
    places: number;
    towns: number;
    bytes: number;
  };
  places: string[];
};

export type PackSummary = {
  version: string;
  manifestUrl: string;
  bytes: number;
  places: number;
  tilesMaxZoom: number;
};

const manifestUrl = (corridor: string): string => `/api/trip/${corridor}/pack`;

const localManifestPath = (corridor: string): string =>
  path.join(process.cwd(), 'public', 'packs', corridor, 'manifest.json');

const isManifest = (value: unknown): value is PackManifest => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<PackManifest>;
  return (
    typeof candidate.version === 'string' &&
    typeof candidate.corridor === 'string' &&
    Array.isArray(candidate.dossiers) &&
    Array.isArray(candidate.places) &&
    !!candidate.tiles &&
    !!candidate.matrix &&
    !!candidate.region
  );
};

/**
 * Reads an immutable manifest built by scripts/build-pack.ts. It never builds
 * or queries the database at request time. R2 is preferred; the local
 * public/packs directory is the development fallback.
 */
export const getPackManifest = async (corridor: string): Promise<PackManifest | null> => {
  if (env.PACK_BASE_URL) {
    try {
      const response = await fetch(
        `${env.PACK_BASE_URL.replace(/\/$/, '')}/${corridor}/manifest.json`,
        { cache: 'no-store' },
      );
      if (response.ok) {
        const parsed: unknown = await response.json();
        if (isManifest(parsed)) return parsed;
      }
    } catch {
      // Fall through to the local copy.
    }
  }

  try {
    const text = await fs.readFile(localManifestPath(corridor), 'utf8');
    const parsed: unknown = JSON.parse(text);
    return isManifest(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const getPackSummary = async (
  corridor: string,
  fallbackPlaces: number,
): Promise<PackSummary> => {
  const manifest = await getPackManifest(corridor);
  if (!manifest) {
    return {
      version: process.env.PACK_VERSION ?? 'unbuilt',
      manifestUrl: manifestUrl(corridor),
      bytes: 0,
      places: fallbackPlaces,
      tilesMaxZoom: 14,
    };
  }

  const dossierBytes = manifest.dossiers.reduce((sum, dossier) => sum + dossier.bytes, 0);
  return {
    version: manifest.version,
    manifestUrl: manifestUrl(corridor),
    bytes: dossierBytes + manifest.tiles.bytes + manifest.matrix.bytes,
    places: manifest.places.length,
    tilesMaxZoom: manifest.tiles.maxZoom,
  };
};

export const assertNoLocationKey = (value: unknown): void => {
  const serialized = JSON.stringify(value);
  if (serialized.includes('"location"') || serialized.includes('publish_site_coordinates')) {
    throw new Error('Pack payload contains a forbidden location key');
  }
};

export const packSummaryLabel = (summary: PackSummary): Localized => ({
  en: `${summary.places} dossiers · ${Math.round(summary.bytes / 1_000_000)} MB map`,
  ta: `${summary.places} ஆவணங்கள் · ${Math.round(summary.bytes / 1_000_000)} MB வரைபடம்`,
});
