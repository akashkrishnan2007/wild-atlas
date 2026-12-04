import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { toRows } from '@/db/queries/util';
import { env } from '@/lib/env';
import { buildTourismSearchQueries } from '@/lib/social/tourism';
import type { Facet } from '@/lib/taxonomy';
import { reverseGeocode } from './geocode';
import { normalizeName } from './normalize';
import type { LatLon } from './types';

export interface AreaAnchor {
  name: string;
  nameTa: string | null;
  placeSlug: string | null;
  lat: number;
  lon: number;
  distanceM: number;
  facets: Facet[];
  accessStatus: string | null;
  source: 'CATALOG';
}

export interface AreaContext {
  locality: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  displayName: string | null;
  anchors: AreaAnchor[];
  /** Tourism-intent content queries, anchored on the nearest reviewed places. */
  searchTerms: string[];
  /** Plain place names for location APIs (Graph place/location search). */
  placeTerms: string[];
  hashtags: string[];
}

type PlaceRow = {
  slug: string;
  name_en: string;
  name_ta: string;
  facets: string[] | null;
  access_status: string | null;
  lat: unknown;
  lon: unknown;
  distance_m: unknown;
};
const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const compactHashtag = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const cleaned = normalizeName(value).replace(/[^a-z0-9]/g, '');
  if (cleaned.length < 4 || cleaned.length > 32) return null;
  return `#${cleaned}`;
};

const unique = (values: Array<string | null | undefined>, limit: number): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= limit) break;
  }
  return out;
};

/** Loads reviewed catalog places near the chosen point. This is DB-driven. */
async function loadCatalogAnchors(center: LatLon, radiusM: number): Promise<AreaAnchor[]> {
  const prefilterM = Math.round(radiusM * 1.6);
  try {
    const result = await db.execute(sql`
      SELECT
        p.slug, p.name_en, p.name_ta, p.facets, p.access_status,
        ST_Y(p.access_point::geometry) AS lat,
        ST_X(p.access_point::geometry) AS lon,
        ST_Distance(
          p.access_point,
          ST_SetSRID(ST_MakePoint(${center.lon}, ${center.lat}), 4326)::geography
        ) AS distance_m
      FROM place p
      WHERE ST_DWithin(
        p.access_point,
        ST_SetSRID(ST_MakePoint(${center.lon}, ${center.lat}), 4326)::geography,
        ${prefilterM}
      )
      ORDER BY distance_m ASC
      LIMIT 24
    `);

    return toRows<PlaceRow>(result)
      .map((row): AreaAnchor | null => {
        const lat = toNumber(row.lat);
        const lon = toNumber(row.lon);
        const distanceM = toNumber(row.distance_m);
        if (lat === null || lon === null) return null;
        return {
          name: row.name_en,
          nameTa: row.name_ta ?? null,
          placeSlug: row.slug ?? null,
          lat,
          lon,
          distanceM: Math.round(distanceM ?? 0),
          facets: Array.isArray(row.facets) ? (row.facets as Facet[]) : [],
          accessStatus: row.access_status ?? null,
          source: 'CATALOG' as const,
        };
      })
      .filter((anchor): anchor is AreaAnchor => Boolean(anchor));
  } catch {
    return [];
  }
}

/**
 * Builds live search context from the chosen coordinates. No hardcoded place
 * names: the locality comes from reverse geocoding, and the anchor names come
 * from the site's existing catalog around the point. Social platforms then fill
 * in the actual spots and media.
 */
export async function resolveAreaContext(
  center: LatLon,
  radiusM: number,
  userQuery?: string | null,
): Promise<AreaContext> {
  const [reverse, anchors] = await Promise.all([
    reverseGeocode(center).catch(() => null),
    loadCatalogAnchors(center, radiusM),
  ]);

  const locality =
    reverse?.locality ??
    reverse?.city ??
    reverse?.district ??
    anchors[0]?.name ??
    null;
  const city = reverse?.city ?? reverse?.district ?? null;
  const district = reverse?.district ?? reverse?.city ?? null;
  const state = reverse?.state ?? null;

  const areaName = city || district || locality || 'this area';

  // Tourism-intent terms: use the nearest reviewed spots and ask what each is
  // known for. Generic names alone can surface disaster or news videos.
  // Use a broader set of anchors so that when the user is near many tourism
  // spots all of them are represented in the search queries.
  const maxTerms = Math.max(2, env.MEDIA_DISCOVERY_MAX_TERMS);
  const searchTerms = buildTourismSearchQueries({
    anchors: anchors.slice(0, 10),
    areaName,
    userQuery,
    limit: maxTerms,
  });

  // Graph place/location APIs need plain names, not long tourism phrases.
  // Administrative zone labels ("Central Zone", "Ward 12") are not useful
  // place queries, so only keep a locality that names a real settlement.
  const localityTerm =
    locality && !/\b(zone|ward|division|taluk|block)\b/i.test(locality) ? locality : null;
  const placeTerms = unique(
    [
      ...anchors.slice(0, 4).map((anchor) => anchor.name),
      localityTerm,
      city,
      district,
      state,
      ...anchors.slice(0, 2).map((anchor) => anchor.nameTa ?? ''),
    ],
    10,
  );

  const hashtags = unique(
    [
      compactHashtag(localityTerm),
      compactHashtag(city),
      compactHashtag(district),
      compactHashtag(state),
      ...anchors.slice(0, 3).map((anchor) => compactHashtag(anchor.name)),
      '#tamilnadutourism',
    ],
    8,
  );

  return {
    locality,
    city,
    district,
    state,
    displayName: reverse?.displayName ?? null,
    anchors,
    searchTerms,
    placeTerms,
    hashtags,
  };
}
