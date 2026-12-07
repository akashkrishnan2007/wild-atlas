import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { nearestPlaceCards } from '@/db/queries/search';
import { toRows } from '@/db/queries/util';
import { haversineMeters } from '@/lib/geo';
import type { ProbeEvidence } from './types';

export type NearestDossier = {
  slug: string;
  name: string;
  distanceM: number;
};

export type NearestTown = {
  slug: string;
  name: string;
  distanceKm: number;
};

export const findNearestDossier = async (
  lat: number,
  lon: number,
  suppliedName?: string | null,
): Promise<NearestDossier | null> => {
  const cards = await nearestPlaceCards({ lat, lon, limit: 3 }).catch(() => []);
  if (cards.length === 0) return null;

  const scored = cards.map((card) => {
    const distanceM = Math.round(
      haversineMeters(
        { lat, lon },
        { lat: card.accessPoint.lat, lon: card.accessPoint.lon },
      ),
    );
    const name = card.name.en.toLowerCase();
    const query = (suppliedName ?? '').toLowerCase();
    const nameMatch = query.length >= 4 && (name.includes(query) || query.includes(name));
    return { card, distanceM, nameMatch };
  });

  const best = scored.sort((a, b) => {
    if (a.nameMatch !== b.nameMatch) return a.nameMatch ? -1 : 1;
    return a.distanceM - b.distanceM;
  })[0];

  if (!best) return null;
  if (best.distanceM > 2_500 && !(best.nameMatch && best.distanceM < 15_000)) return null;

  return {
    slug: best.card.slug,
    name: best.card.name.en,
    distanceM: best.distanceM,
  };
};

export const findNearestTown = async (
  lat: number,
  lon: number,
): Promise<NearestTown | null> => {
  const result = await db.execute(sql`
    SELECT
      t.slug,
      t.name_en,
      ST_Distance(
        t.location,
        ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography
      ) AS distance_m
    FROM town t
    ORDER BY distance_m ASC
    LIMIT 1
  `);
  const row = toRows<{ slug: string; name_en: string; distance_m: unknown }>(result)[0];
  if (!row) return null;
  const distanceM = Number(row.distance_m);
  return {
    slug: row.slug,
    name: row.name_en,
    distanceKm: Math.round((Number.isFinite(distanceM) ? distanceM : 0) / 100) / 10,
  };
};

export const dossierEvidence = (dossier: NearestDossier): ProbeEvidence => ({
  id: `catalogue-${dossier.slug}`,
  kind: 'CATALOGUE',
  publisher: 'Wild Atlas',
  title: dossier.name,
  url: `/place/${dossier.slug}`,
  snippet: `Published dossier ${dossier.distanceM} m from this point. Open it for the sourced access notes.`,
  retrievedAt: new Date().toISOString().slice(0, 10),
  license: 'Wild Atlas editorial',
  official: false,
  distanceM: dossier.distanceM,
  match: dossier.distanceM <= 2_500 ? 'NAME' : 'NEARBY',
});
