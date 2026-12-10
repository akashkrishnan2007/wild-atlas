import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import type { Bbox } from '@/lib/geo';
import type { Facet } from '@/lib/taxonomy';
import type { Distance, GeoPoint, PlaceCard } from '@/lib/types';
import { routeMetricsForShortlist } from '@/lib/telegram/route';
import { dateOnly, int, iso, localized, num, stringArray, toRows } from './util';
import { ensureAlertsSchema } from './alerts-schema';

export type PlaceCardQuery = {
  town?: { id: string; slug: string } | null;
  withinMinutes?: number | null;
  facets?: Facet[];
  bbox?: Bbox | null;
  limit: number;
  nearest?: { lon: number; lat: number } | null;
};

export type PlaceCardRow = {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  summary_en: string;
  summary_ta: string;
  facets: string[] | null;
  access_status: string;
  lon: unknown;
  lat: unknown;
  access_point_label_en: string | null;
  access_point_label_ta: string | null;
  last_verified_at: unknown;
  thumbnail_url: string | null;
  road_km: unknown;
  drive_minutes: unknown;
  computed_at: unknown;
  engine: string | null;
  from_town: string | null;
  crow_m: unknown;
  obscurity_score: unknown;
  narrative_score: unknown;
  rising_score: unknown;
};

export const placeCardSelect = (opts: PlaceCardQuery): SQL => {
  const townId = opts.town?.id ?? null;
  const townSlug = opts.town?.slug ?? null;
  const nearest = opts.nearest ?? null;

  const crow = nearest
    ? sql`ST_Distance(
        p.access_point,
        ST_SetSRID(ST_MakePoint(${nearest.lon}, ${nearest.lat}), 4326)::geography
      )`
    : sql`NULL::double precision`;

  return sql`
    SELECT
      p.id, p.slug, p.name_en, p.name_ta, p.summary_en, p.summary_ta,
      p.facets, p.access_status,
      p.obscurity_score, p.narrative_score, p.rising_score,
      ST_X(p.access_point::geometry) AS lon,
      ST_Y(p.access_point::geometry) AS lat,
      p.access_point_label_en, p.access_point_label_ta,
      p.last_verified_at,
      (
        SELECT i.url FROM image i
        WHERE i.place_id = p.id
          AND i.license IS NOT NULL AND i.license <> ''
          AND i.attribution IS NOT NULL AND i.attribution <> ''
        ORDER BY i.created_at ASC
        LIMIT 1
      ) AS thumbnail_url,
      pt.road_km, pt.drive_minutes, pt.computed_at, pt.engine,
      ${townSlug}::text AS from_town,
      ${crow} AS crow_m
    FROM public_place p
    LEFT JOIN place_town pt
      ON pt.place_id = p.id AND pt.town_id = ${townId}::uuid
  `;
};

const placeCardOrder = (opts: PlaceCardQuery): SQL => {
  if (opts.nearest) return sql`ORDER BY crow_m ASC NULLS LAST, p.name_en ASC`;
  if (opts.town && opts.withinMinutes) {
    return sql`ORDER BY pt.drive_minutes ASC NULLS LAST, p.name_en ASC`;
  }
  return sql`ORDER BY p.name_en ASC`;
};

export const mapPlaceCard = (row: PlaceCardRow): PlaceCard => {
  const accessPoint: GeoPoint = {
    lon: num(row.lon) ?? 0,
    lat: num(row.lat) ?? 0,
  };

  let distance: Distance | null = null;
  const roadKm = num(row.road_km);
  const driveMinutes = int(row.drive_minutes);
  const engine = row.engine as string | null;
  if (roadKm !== null && driveMinutes !== null && row.from_town) {
    distance = {
      kind: 'ROAD',
      roadKm,
      driveMinutes,
      fromTown: row.from_town,
      computedAt: iso(row.computed_at) ?? new Date(0).toISOString(),
      engine: engine ?? undefined,
    };
  } else {
    const crowM = num(row.crow_m);
    if (crowM !== null) {
      distance = { kind: 'CROW', crowM: Math.round(crowM) };
    }
  }

  return {
    slug: row.slug,
    name: localized(row.name_en, row.name_ta),
    summary: localized(row.summary_en, row.summary_ta),
    facets: stringArray<Facet>(row.facets),
    accessStatus: row.access_status as PlaceCard['accessStatus'],
    accessPoint,
    accessPointLabel: localized(row.access_point_label_en, row.access_point_label_ta),
    lastVerifiedAt: dateOnly(row.last_verified_at) ?? '',
    thumbnailUrl: row.thumbnail_url,
    distance,
  };
};

export const listPlaceCards = async (opts: PlaceCardQuery): Promise<PlaceCard[]> => {
  await ensureAlertsSchema();
  const conditions: SQL[] = [];
  if (opts.town && opts.withinMinutes) {
    conditions.push(sql`pt.drive_minutes <= ${opts.withinMinutes}`);
  }
  if (opts.facets && opts.facets.length > 0) {
    conditions.push(sql`p.facets && ${sql.param(opts.facets)}::text[]`);
  }
  if (opts.bbox) {
    conditions.push(sql`
      ST_Intersects(
        p.access_point::geometry,
        ST_MakeEnvelope(
          ${opts.bbox.minLon}, ${opts.bbox.minLat},
          ${opts.bbox.maxLon}, ${opts.bbox.maxLat},
          4326
        )
      )
    `);
  }

  const where = conditions.length
    ? sql`WHERE ${sql.join(conditions, sql` AND `)}`
    : sql``;

  const result = await db.execute(sql`
    ${placeCardSelect(opts)}
    ${where}
    ${placeCardOrder(opts)}
    LIMIT ${Math.min(200, Math.max(1, opts.limit))}
  `);

  return toRows<PlaceCardRow>(result).map(mapPlaceCard);
};

export const getPlaceCards = async (limit = 200): Promise<PlaceCard[]> =>
  listPlaceCards({ limit });

export type NearbyOptions = {
  lat: number;
  lon: number;
  radiusM: number;
  facets?: Facet[];
  limit?: number;
  recommendableOnly?: boolean;
  timezone?: string;
};

export const getNearbyPlaceCards = async (opts: NearbyOptions): Promise<PlaceCard[]> => {
  const prefilterM = Math.round(opts.radiusM);
  const conditions: SQL[] = [
    sql`ST_DWithin(
      p.access_point,
      ST_SetSRID(ST_MakePoint(${opts.lon}, ${opts.lat}), 4326)::geography,
      ${prefilterM}
    )`,
  ];
  if (opts.facets && opts.facets.length > 0) {
    conditions.push(sql`p.facets && ${sql.param(opts.facets)}::text[]`);
  }
  if (opts.recommendableOnly) {
    conditions.push(sql`is_recommendable(p.id, now(), ${opts.timezone ?? 'Asia/Kolkata'})`);
  }

  const result = await db.execute(sql`
    ${placeCardSelect({ nearest: { lon: opts.lon, lat: opts.lat }, limit: 30 })}
    WHERE ${sql.join(conditions, sql` AND `)}
    ORDER BY crow_m ASC NULLS LAST, p.name_en ASC
    LIMIT 30
  `);

  const rows = toRows<PlaceCardRow>(result);
  if (rows.length === 0) return [];

  const routeMap = await routeMetricsForShortlist(
    { lat: opts.lat, lon: opts.lon },
    rows.map((row) => ({
      placeId: row.id,
      lat: num(row.lat) ?? 0,
      lon: num(row.lon) ?? 0,
    })),
  );

  const enriched = rows
    .map((row) => {
      const card = mapPlaceCard(row);
      const crowM = num(row.crow_m) ?? 0;
      const metric = routeMap.get(row.id);

      if (metric) {
        return {
          card: {
            ...card,
            distance: {
              kind: 'ROAD' as const,
              roadKm: metric.roadKm,
              driveMinutes: metric.driveMinutes,
              fromTown: 'your location',
              computedAt: new Date().toISOString(),
            },
          },
          sortMinutes: metric.driveMinutes,
          withinRadius: crowM <= opts.radiusM,
        };
      }

      const estimatedRoadMinutes = Math.max(1, Math.round(((crowM * 1.35) / 1000 / 35) * 60));
      return {
        card,
        sortMinutes: estimatedRoadMinutes,
        withinRadius: crowM <= opts.radiusM,
      };
    })
    .filter((entry) => entry.withinRadius)
    .sort((a, b) => a.sortMinutes - b.sortMinutes);

  return enriched
    .slice(0, Math.min(50, Math.max(1, opts.limit ?? 50)))
    .map((entry) => entry.card);
};

export const getPlaceCardsBySlugs = async (
  slugs: string[],
  town?: { id: string; slug: string } | null,
): Promise<PlaceCard[]> => {
  if (slugs.length === 0) return [];
  const result = await db.execute(sql`
    ${placeCardSelect({ town, limit: slugs.length })}
    WHERE p.slug = ANY(${sql.param(slugs)}::text[])
    LIMIT ${Math.min(200, slugs.length)}
  `);
  return toRows<PlaceCardRow>(result).map(mapPlaceCard);
};
