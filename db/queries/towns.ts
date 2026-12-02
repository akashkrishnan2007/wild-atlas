import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import type { TownDto } from '@/lib/types';
import { isStale } from '@/lib/dates';
import type { TownService } from '@/lib/taxonomy';
import { dateOnly, int, iso, localized, num, stringArray, toRows } from './util';

export type TownRow = {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  services: TownService[];
  is_gateway: boolean;
};

export type TownMatrixInfo = {
  total: number;
  computedAt: string | null;
  engine: string | null;
  stale: boolean;
};

export const getTownBySlug = async (slug: string): Promise<TownRow | null> => {
  const result = await db.execute(sql`
    SELECT t.id, t.slug, t.name_en, t.name_ta, t.services, t.is_gateway
    FROM town t
    WHERE t.slug = ${slug}
    LIMIT 1
  `);
  const row = toRows<TownRow>(result)[0];
  return row ?? null;
};

export const getTownMatrixInfo = async (townId: string): Promise<TownMatrixInfo> => {
  const result = await db.execute(sql`
    SELECT
      count(*)::int AS total,
      max(pt.computed_at) AS computed_at,
      min(pt.engine) AS engine
    FROM place_town pt
    WHERE pt.town_id = ${townId}::uuid
  `);
  const row = toRows<{ total: number | string; computed_at: unknown; engine: string | null }>(
    result,
  )[0];
  const computedAt = iso(row?.computed_at);
  return {
    total: int(row?.total) ?? 0,
    computedAt,
    engine: row?.engine ?? null,
    stale: computedAt ? isStale(computedAt) : false,
  };
};

type TownListRow = {
  slug: string;
  name_en: string;
  name_ta: string;
  character_en: string | null;
  character_ta: string | null;
  elevation_m: number | null;
  stay_count: number | null;
  services: string[] | null;
  road_in: string | null;
  seasonal_risk: string | null;
  is_gateway: boolean;
  last_verified_at: unknown;
  matrix_computed_at: unknown;
};

export const listTowns = async (eligible = true): Promise<TownDto[]> => {
  const eligibility = eligible
    ? sql`
        WHERE t.stay_count >= 3
          AND t.services @> ARRAY['FUEL']::text[]
          AND t.road_in IN ('PAVED', 'GHAT')
          AND t.last_verified_at >= current_date - 180
      `
    : sql``;

  const result = await db.execute(sql`
    SELECT
      t.slug, t.name_en, t.name_ta,
      t.character_en, t.character_ta,
      t.elevation_m, t.stay_count, t.services,
      t.road_in, t.seasonal_risk, t.is_gateway, t.last_verified_at,
      (SELECT max(pt.computed_at) FROM place_town pt WHERE pt.town_id = t.id) AS matrix_computed_at
    FROM town t
    ${eligibility}
    ORDER BY t.is_gateway DESC, t.name_en ASC
    LIMIT 100
  `);

  return toRows<TownListRow>(result).map((row) => {
    const computedAt = iso(row.matrix_computed_at);
    return {
      slug: row.slug,
      name: localized(row.name_en, row.name_ta),
      character: localized(row.character_en, row.character_ta),
      elevationM: int(row.elevation_m),
      stayCount: int(row.stay_count) ?? 0,
      services: stringArray<TownService>(row.services),
      roadIn: (row.road_in as TownDto['roadIn']) ?? null,
      seasonalRisk: (row.seasonal_risk as TownDto['seasonalRisk']) ?? null,
      isGateway: Boolean(row.is_gateway),
      lastVerifiedAt: dateOnly(row.last_verified_at),
      matrix: {
        computedAt,
        stale: computedAt ? isStale(computedAt) : false,
      },
    };
  });
};

/** Internal only: the town centre, used for nearest-place fallbacks. */
export const getTownPoint = async (
  slug: string,
): Promise<{ lon: number; lat: number } | null> => {
  const result = await db.execute(sql`
    SELECT
      ST_X(t.location::geometry) AS lon,
      ST_Y(t.location::geometry) AS lat
    FROM town t
    WHERE t.slug = ${slug}
    LIMIT 1
  `);
  const row = toRows<{ lon: unknown; lat: unknown }>(result)[0];
  if (!row) return null;
  const lon = num(row.lon);
  const lat = num(row.lat);
  return lon === null || lat === null ? null : { lon, lat };
};

export type TownCatalogEntry = {
  slug: string;
  nameEn: string;
  nameTa: string;
};

export const getTownCatalog = async (): Promise<TownCatalogEntry[]> => {
  const result = await db.execute(sql`
    SELECT slug, name_en, name_ta
    FROM town
    ORDER BY name_en ASC
    LIMIT 100
  `);
  return toRows<{ slug: string; name_en: string; name_ta: string }>(result).map((row) => ({
    slug: row.slug,
    nameEn: row.name_en,
    nameTa: row.name_ta,
  }));
};

/** Internal helper: coarse distance from a town centre to a point, used only in SQL. */
export const townDistanceSql = (townId: string, lon: number, lat: number) => sql`
  ST_Distance(
    (SELECT location FROM town WHERE id = ${townId}::uuid),
    ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography
  )
`;

export const townNumeric = (value: unknown): number | null => num(value);
