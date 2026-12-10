import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import type { AccessStatus, Confidence, Facet } from '@/lib/taxonomy';
import type { Localized } from '@/lib/types';
import { CORRIDORS } from '@/lib/taxonomy';
import { countCorridorPlaces } from './taxonomy';
import { dateOnly, int, localized, stringArray, toRows } from './util';
import { ensureAlertsSchema } from './alerts-schema';

export type AtlasStats = {
  places: number;
  towns: number;
  sources: number;
  primarySources: number;
  claims: number;
  routes: number;
  sourced: number;
  partial: number;
  unverified: number;
  permitPlaces: number;
  townRows: number;
  latestReview: string | null;
};

export type AtlasBoardRow = {
  slug: string;
  name: Localized;
  summary: Localized;
  facets: Facet[];
  accessStatus: AccessStatus;
  confidence: Confidence;
  permitRequired: boolean;
  lastReviewedAt: string;
  accessPointLabel: Localized;
  thumbnailUrl: string | null;
};

export type AtlasCorridor = {
  slug: string;
  label: Localized;
  places: number;
};

export type AtlasOverview = {
  stats: AtlasStats;
  board: AtlasBoardRow[];
  corridors: AtlasCorridor[];
};

type BoardQueryRow = {
  slug: string;
  name_en: string;
  name_ta: string;
  summary_en: string;
  summary_ta: string;
  facets: string[] | null;
  access_status: string;
  confidence: string;
  permit_required: boolean;
  last_verified_at: unknown;
  access_point_label_en: string | null;
  access_point_label_ta: string | null;
  thumbnail_url: string | null;
};

export const getAtlasStats = async (): Promise<AtlasStats> => {
  await ensureAlertsSchema();
  const statsResult = await db.execute(sql`
    SELECT
      (SELECT count(*) FROM public_place)::int AS places,
      (
        SELECT count(DISTINCT pt.town_id)
        FROM place_town pt
        JOIN public_place p ON p.id = pt.place_id
      )::int AS towns,
      (
        SELECT count(*) FROM source s
        JOIN public_place p ON p.id = s.place_id
      )::int AS sources,
      (
        SELECT count(*) FROM source s
        JOIN public_place p ON p.id = s.place_id
        WHERE s.grade IN ('A', 'B')
      )::int AS primary_sources,
      (
        SELECT count(*) FROM claim c
        JOIN public_place p ON p.id = c.place_id
      )::int AS claims,
      (
        SELECT count(*) FROM place_town pt
        JOIN public_place p ON p.id = pt.place_id
      )::int AS routes,
      (SELECT count(*) FROM public_place WHERE confidence = 'SOURCED')::int AS sourced,
      (SELECT count(*) FROM public_place WHERE confidence = 'PARTIAL')::int AS partial,
      (SELECT count(*) FROM public_place WHERE confidence = 'UNVERIFIED')::int AS unverified,
      (SELECT count(*) FROM public_place WHERE permit_required)::int AS permit_places,
      (SELECT count(*) FROM town)::int AS town_rows,
      (SELECT max(last_verified_at) FROM public_place) AS latest_review
  `);

  const statsRow = toRows<{
    places: unknown;
    towns: unknown;
    sources: unknown;
    primary_sources: unknown;
    claims: unknown;
    routes: unknown;
    sourced: unknown;
    partial: unknown;
    unverified: unknown;
    permit_places: unknown;
    town_rows: unknown;
    latest_review: unknown;
  }>(statsResult)[0];

  return {
    places: int(statsRow?.places) ?? 0,
    towns: int(statsRow?.towns) ?? 0,
    sources: int(statsRow?.sources) ?? 0,
    primarySources: int(statsRow?.primary_sources) ?? 0,
    claims: int(statsRow?.claims) ?? 0,
    routes: int(statsRow?.routes) ?? 0,
    sourced: int(statsRow?.sourced) ?? 0,
    partial: int(statsRow?.partial) ?? 0,
    unverified: int(statsRow?.unverified) ?? 0,
    permitPlaces: int(statsRow?.permit_places) ?? 0,
    townRows: int(statsRow?.town_rows) ?? 0,
    latestReview: dateOnly(statsRow?.latest_review),
  };
};

export const getAtlasOverview = async (): Promise<AtlasOverview> => {
  const schemaReady = await ensureAlertsSchema();
  if (!schemaReady) {
    // ensureAlertsSchema swallows its own error; re-run the minimum check so
    // Next.js surfaces the real Postgres message instead of "Failed query".
    await db.execute(sql`SELECT to_regclass('public.public_place')`);
  }
  const [stats, boardResult, corridorCounts] = await Promise.all([
    getAtlasStats(),
    db.execute(sql`
      SELECT
        p.slug, p.name_en, p.name_ta, p.summary_en, p.summary_ta,
        p.facets, p.access_status, p.confidence, p.permit_required,
        p.last_verified_at,
        p.access_point_label_en, p.access_point_label_ta,
        (
          SELECT i.url FROM image i
          WHERE i.place_id = p.id
            AND i.license IS NOT NULL AND i.license <> ''
            AND i.attribution IS NOT NULL AND i.attribution <> ''
          ORDER BY i.created_at ASC
          LIMIT 1
        ) AS thumbnail_url
      FROM public_place p
      ORDER BY p.name_en ASC
      LIMIT 200
    `),
    countCorridorPlaces().catch(
      () => Object.fromEntries(CORRIDORS.map((corridor) => [corridor.slug, 0])) as Record<string, number>,
    ),
  ]);

  const board: AtlasBoardRow[] = toRows<BoardQueryRow>(boardResult).map((row) => ({
    slug: row.slug,
    name: localized(row.name_en, row.name_ta),
    summary: localized(row.summary_en, row.summary_ta),
    facets: stringArray<Facet>(row.facets),
    accessStatus: row.access_status as AccessStatus,
    confidence: row.confidence as Confidence,
    permitRequired: Boolean(row.permit_required),
    lastReviewedAt: dateOnly(row.last_verified_at) ?? '',
    accessPointLabel: localized(row.access_point_label_en, row.access_point_label_ta),
    thumbnailUrl: row.thumbnail_url,
  }));

  const corridors: AtlasCorridor[] = CORRIDORS.map((corridor) => ({
    slug: corridor.slug,
    label: corridor.label,
    places: corridorCounts[corridor.slug] ?? 0,
  }));

  return { stats, board, corridors };
};
