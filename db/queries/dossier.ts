import { sql } from 'drizzle-orm';
import { db, type Db } from '@/db/client';
import type {
  BaseTownDto,
  ClaimDto,
  Dossier,
  ImageDto,
  SourceDto,
} from '@/lib/types';
import type { PlaceBody } from '@/db/schema/place';
import {
  dateOnly,
  displayName,
  hhmm,
  int,
  iso,
  localized,
  localizedOrNull,
  num,
  stringArray,
  toRows,
} from './util';

type DossierRow = {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  summary_en: string;
  summary_ta: string;
  body_en: PlaceBody | null;
  body_ta: PlaceBody | null;
  facets: string[] | null;
  access_status: string;
  lon: unknown;
  lat: unknown;
  access_point_label_en: string | null;
  access_point_label_ta: string | null;
  safety_class: string;
  cultural_status: string;
  confidence: string;
  last_verified_at: unknown;
  reviewed_by: string | null;
  tamil_reviewed_by: string | null;
  season_start_month: number | null;
  season_end_month: number | null;
  access_opens: unknown;
  access_closes: unknown;
  closed_days: string | null;
  permit_required: boolean;
  permit_note_en: string | null;
  permit_note_ta: string | null;
  night_driving_banned: boolean;
  carrying_capacity_note_en: string | null;
  carrying_capacity_note_ta: string | null;
  last_mile_surface: string | null;
  last_mile_km: unknown;
  last_mile_minutes: number | null;
  last_mile_note_en: string | null;
  last_mile_note_ta: string | null;
  narrative_score: unknown;
};

export type DossierLookup =
  | { status: 'ok'; dossier: Dossier }
  | { status: 'not_found' }
  | { status: 'not_public' }
  | { status: 'gone' };

const mainQuery = (slug: string) => sql`
  SELECT
    p.id, p.slug, p.name_en, p.name_ta,
    p.summary_en, p.summary_ta, p.body_en, p.body_ta,
    p.facets, p.access_status,
    ST_X(p.access_point::geometry) AS lon,
    ST_Y(p.access_point::geometry) AS lat,
    p.access_point_label_en, p.access_point_label_ta,
    p.safety_class, p.cultural_status, p.confidence,
    p.last_verified_at, p.reviewed_by, p.tamil_reviewed_by,
    p.season_start_month, p.season_end_month,
    p.access_opens, p.access_closes, p.closed_days,
    p.permit_required, p.permit_note_en, p.permit_note_ta,
    p.night_driving_banned,
    p.carrying_capacity_note_en, p.carrying_capacity_note_ta,
    p.last_mile_surface, p.last_mile_km, p.last_mile_minutes,
    p.last_mile_note_en, p.last_mile_note_ta,
    p.narrative_score
  FROM public_place p
  WHERE p.slug = ${slug}
  LIMIT 1
`;

export const getDossier = async (
  slug: string,
  client: Db = db,
): Promise<DossierLookup> => {
  const mainResult = await client.execute(mainQuery(slug));
  const row = toRows<DossierRow>(mainResult)[0];

  if (!row) {
    const fallback = await client.execute(sql`
      SELECT
        p.id,
        p.access_status,
        p.confidence,
        EXISTS (
          SELECT 1 FROM verification_event ve
          WHERE ve.place_id = p.id AND ve.outcome = 'RETIRED'
        ) AS retired
      FROM place p
      WHERE p.slug = ${slug}
      LIMIT 1
    `);
    const existing = toRows<{
      access_status: string;
      confidence: string;
      retired: boolean;
    }>(fallback)[0];

    if (
      existing &&
      existing.retired &&
      existing.access_status === 'CLOSED' &&
      existing.confidence === 'PARTIAL'
    ) {
      return { status: 'gone' };
    }
    if (existing) return { status: 'not_public' };
    return { status: 'not_found' };
  }

  const [sourceRows, claimRows, imageRows, baseTownRows] = await Promise.all([
    client.execute(sql`
      SELECT id, grade, kind, title, url, retrieved_at, notes
      FROM source
      WHERE place_id = ${row.id}::uuid
      ORDER BY grade ASC, retrieved_at DESC
      LIMIT 50
    `),
    client.execute(sql`
      SELECT id, section, statement_en, statement_ta, source_id, is_folklore
      FROM claim
      WHERE place_id = ${row.id}::uuid
      ORDER BY
        CASE section
          WHEN 'documented' THEN 1
          WHEN 'access' THEN 2
          WHEN 'practical' THEN 3
          WHEN 'lore' THEN 4
          ELSE 5
        END,
        created_at ASC
      LIMIT 100
    `),
    client.execute(sql`
      SELECT url, width, height, license, attribution, source_url
      FROM image
      WHERE place_id = ${row.id}::uuid
        AND license IS NOT NULL AND license <> ''
        AND attribution IS NOT NULL AND attribution <> ''
      ORDER BY created_at ASC
      LIMIT 20
    `),
    client.execute(sql`
      SELECT
        t.slug, t.name_en, t.name_ta,
        t.character_en, t.character_ta,
        t.services, t.is_gateway,
        pt.road_km, pt.drive_minutes
      FROM place_town pt
      JOIN town t ON t.id = pt.town_id
      WHERE pt.place_id = ${row.id}::uuid
        AND t.stay_count >= 3
        AND t.services @> ARRAY['FUEL']::text[]
        AND t.road_in IN ('PAVED', 'GHAT')
        AND t.last_verified_at >= current_date - 180
      ORDER BY pt.drive_minutes ASC
      LIMIT 3
    `),
  ]);

  const sources: SourceDto[] = toRows<{
    id: string;
    grade: string;
    kind: string;
    title: string;
    url: string | null;
    retrieved_at: unknown;
    notes: string | null;
  }>(sourceRows).map((source) => ({
    id: source.id,
    grade: source.grade as SourceDto['grade'],
    kind: source.kind,
    title: source.title,
    url: source.url,
    retrievedAt: dateOnly(source.retrieved_at) ?? '',
    notes: source.notes,
  }));

  const claims: ClaimDto[] = toRows<{
    id: string;
    section: string;
    statement_en: string;
    statement_ta: string;
    source_id: string | null;
    is_folklore: boolean;
  }>(claimRows).map((claim) => ({
    id: claim.id,
    section: claim.section as ClaimDto['section'],
    statement: localized(claim.statement_en, claim.statement_ta),
    sourceId: claim.source_id,
    isFolklore: Boolean(claim.is_folklore),
  }));

  const images: ImageDto[] = toRows<{
    url: string;
    width: number | null;
    height: number | null;
    license: string;
    attribution: string;
    source_url: string | null;
  }>(imageRows).map((image) => ({
    url: image.url,
    width: int(image.width),
    height: int(image.height),
    license: image.license,
    attribution: image.attribution,
    sourceUrl: image.source_url,
  }));

  const baseTowns: BaseTownDto[] = toRows<{
    slug: string;
    name_en: string;
    name_ta: string;
    character_en: string | null;
    character_ta: string | null;
    services: string[] | null;
    is_gateway: boolean;
    road_km: unknown;
    drive_minutes: number | null;
  }>(baseTownRows).map((town) => ({
    slug: town.slug,
    name: localized(town.name_en, town.name_ta),
    character: localized(town.character_en, town.character_ta),
    roadKm: num(town.road_km) ?? 0,
    driveMinutes: int(town.drive_minutes) ?? 0,
    services: stringArray<BaseTownDto['services'][number]>(town.services),
    isGateway: Boolean(town.is_gateway),
  }));

  const bodyEn = row.body_en ?? {};
  const bodyTa = row.body_ta ?? {};
  const secular = row.cultural_status === 'SECULAR';
  const lastMileSurface = row.last_mile_surface as Dossier['lastMile']['surface'];

  const dossier: Dossier = {
    slug: row.slug,
    name: localized(row.name_en, row.name_ta),
    summary: localized(row.summary_en, row.summary_ta),
    story: localized(bodyEn.story ?? '', bodyTa.story ?? ''),
    body: {
      documented: localizedOrNull(bodyEn.documented, bodyTa.documented),
      lore: localizedOrNull(bodyEn.lore, bodyTa.lore),
      gettingThere: localizedOrNull(bodyEn.gettingThere, bodyTa.gettingThere),
      practical: localizedOrNull(bodyEn.practical, bodyTa.practical),
    },
    facets: stringArray<Dossier['facets'][number]>(row.facets),
    accessStatus: row.access_status as Dossier['accessStatus'],
    accessPoint: { lon: num(row.lon) ?? 0, lat: num(row.lat) ?? 0 },
    accessPointLabel: localized(row.access_point_label_en, row.access_point_label_ta),
    safetyClass: row.safety_class as Dossier['safetyClass'],
    culturalStatus: row.cultural_status as Dossier['culturalStatus'],
    confidence: row.confidence as Dossier['confidence'],
    lastVerifiedAt: dateOnly(row.last_verified_at) ?? '',
    verifiedBy: displayName(row.reviewed_by ?? row.tamil_reviewed_by),
    sources,
    claims,
    images,
    baseTowns,
    lastMile: {
      surface: lastMileSurface ?? null,
      km: num(row.last_mile_km),
      minutes: int(row.last_mile_minutes),
      note: localizedOrNull(row.last_mile_note_en, row.last_mile_note_ta),
    },
    accessWindow: {
      opens: hhmm(row.access_opens),
      closes: hhmm(row.access_closes),
      closedDays: row.closed_days,
      permitRequired: Boolean(row.permit_required),
      permitNote: localizedOrNull(row.permit_note_en, row.permit_note_ta),
      nightDrivingBanned: Boolean(row.night_driving_banned),
      seasonStartMonth: int(row.season_start_month),
      seasonEndMonth: int(row.season_end_month),
    },
    carryingCapacityNote: localizedOrNull(
      row.carrying_capacity_note_en,
      row.carrying_capacity_note_ta,
    ),
    narrativeScore: secular ? num(row.narrative_score) : null,
  };

  return { status: 'ok', dossier };
};

/** Cheap existence check used by corrections without exposing publishability. */
export const isPublicPlace = async (slug: string): Promise<boolean> => {
  const result = await db.execute(sql`
    SELECT 1 FROM public_place WHERE slug = ${slug} LIMIT 1
  `);
  return toRows<{ '?column?': number }>(result).length > 0;
};

export const dossierUpdatedAt = (): string =>
  iso(new Date()) ?? new Date().toISOString();
