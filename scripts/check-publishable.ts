import { closeScriptDb, scriptSql } from './db';
import { publishable, type PublishablePlaceInput } from '../lib/publishable';
import type { AccessStatus, Confidence, CulturalStatus } from '../lib/taxonomy';

type PlaceRow = {
  id: string;
  slug: string;
  name_en: string | null;
  name_ta: string | null;
  summary_en: string | null;
  summary_ta: string | null;
  body_en: { documented?: string | null } | null;
  body_ta: { documented?: string | null } | null;
  has_access_point: boolean;
  access_status: string | null;
  confidence: string | null;
  season_start_month: number | null;
  season_end_month: number | null;
  cultural_status: string;
  narrative_score: string | number | null;
  last_verified_at: string | Date | null;
  publish_site_coordinates: boolean;
  authored_by: string | null;
  reviewed_by: string | null;
  tamil_reviewed_by: string | null;
};

const dateOnly = (value: string | Date | null): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
};

const main = async (): Promise<void> => {
  const places = (await scriptSql`
    SELECT
      id, slug, name_en, name_ta, summary_en, summary_ta, body_en, body_ta,
      (access_point IS NOT NULL) AS has_access_point,
      access_status, confidence, season_start_month, season_end_month,
      cultural_status, narrative_score, last_verified_at,
      publish_site_coordinates, authored_by, reviewed_by, tamil_reviewed_by
    FROM place
    ORDER BY slug
    LIMIT 1000
  `) as PlaceRow[];

  const sources = (await scriptSql`
    SELECT place_id, grade, url FROM source LIMIT 10000
  `) as { place_id: string; grade: 'A' | 'B' | 'C' | 'D'; url: string | null }[];
  const claims = (await scriptSql`
    SELECT place_id, section, source_id FROM claim LIMIT 10000
  `) as {
    place_id: string;
    section: 'documented' | 'lore' | 'practical' | 'access';
    source_id: string | null;
  }[];
  const images = (await scriptSql`
    SELECT place_id, license, attribution FROM image LIMIT 10000
  `) as {
    place_id: string;
    license: string | null;
    attribution: string | null;
  }[];

  const byPlace = <T extends { place_id: string }>(rows: T[]): Map<string, T[]> => {
    const map = new Map<string, T[]>();
    for (const row of rows) {
      const list = map.get(row.place_id) ?? [];
      list.push(row);
      map.set(row.place_id, list);
    }
    return map;
  };

  const sourcesByPlace = byPlace(sources);
  const claimsByPlace = byPlace(claims);
  const imagesByPlace = byPlace(images);

  let expectedPublic = 0;
  let failed = 0;

  for (const row of places) {
    const input: PublishablePlaceInput = {
      nameEn: row.name_en,
      nameTa: row.name_ta,
      summaryEn: row.summary_en,
      summaryTa: row.summary_ta,
      bodyEn: row.body_en,
      bodyTa: row.body_ta,
      accessPoint: row.has_access_point ? {} : null,
      accessStatus: row.access_status as AccessStatus | null,
      confidence: row.confidence as Confidence | null,
      seasonStartMonth: row.season_start_month,
      seasonEndMonth: row.season_end_month,
      culturalStatus: row.cultural_status as CulturalStatus,
      narrativeScore: row.narrative_score,
      lastVerifiedAt: dateOnly(row.last_verified_at),
      publishSiteCoordinates: row.publish_site_coordinates,
      authoredBy: row.authored_by,
      reviewedBy: row.reviewed_by,
      tamilReviewedBy: row.tamil_reviewed_by,
      sources: (sourcesByPlace.get(row.id) ?? []).map((source) => ({ grade: source.grade, url: source.url })),
      claims: (claimsByPlace.get(row.id) ?? []).map((claim) => ({
        section: claim.section,
        sourceId: claim.source_id,
      })),
      images: (imagesByPlace.get(row.id) ?? []).map((image) => ({
        license: image.license,
        attribution: image.attribution,
      })),
    };

    const result = publishable(input);
    if (result.ok) {
      expectedPublic += 1;
      continue;
    }

    failed += 1;
    console.error(`FAIL ${row.slug}`);
    for (const reason of result.reasons) console.error(`  - ${reason}`);
  }

  const viewCount = (await scriptSql`
    SELECT count(*)::int AS count FROM public_place
  `) as { count: number }[];
  const actualPublic = viewCount[0]?.count ?? 0;

  if (actualPublic !== expectedPublic) {
    failed += 1;
    console.error(
      `FAIL public_place parity: TypeScript predicate allows ${expectedPublic} ` +
        `place(s), the SQL view exposes ${actualPublic}.`,
    );
  }

  const forbiddenColumns = (await scriptSql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_name = 'public_place'
      AND column_name IN ('location', 'publish_site_coordinates')
  `) as { column_name: string }[];
  if (forbiddenColumns.length > 0) {
    failed += 1;
    console.error(
      `FAIL public_place exposes forbidden column(s): ` +
        forbiddenColumns.map((column) => column.column_name).join(', '),
    );
  }

  const sample = (await scriptSql`
    SELECT row_to_json(p) AS row FROM public_place p LIMIT 1
  `) as { row: Record<string, unknown> }[];
  const serialized = JSON.stringify(sample[0]?.row ?? {});
  if (serialized.includes('"location"') || serialized.includes('publish_site_coordinates')) {
    failed += 1;
    console.error('FAIL public_place row contains a forbidden location key.');
  }

  if (failed > 0) {
    console.error(`\n${failed} publishability failure(s).`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `✓ all ${places.length} place(s) publishable; public_place exposes ${actualPublic}.`,
  );
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeScriptDb();
  });
