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
  sources: Array<{ grade: string; url: string | null }>;
  claims: Array<{ section: string; source_id: string | null }>;
  images: Array<{ license: string | null; attribution: string | null }>;
};

const dateOnly = (value: string | Date | null): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
};

const rowToInput = (row: PlaceRow): PublishablePlaceInput => ({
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
  sources: (row.sources ?? []).map((s) => ({ grade: s.grade as 'A' | 'B' | 'C' | 'D', url: s.url })),
  claims: (row.claims ?? []).map((c) => ({ section: c.section as 'documented' | 'lore' | 'practical' | 'access', sourceId: c.source_id })),
  images: (row.images ?? []).map((i) => ({ license: i.license, attribution: i.attribution })),
});

const main = async (): Promise<void> => {
  console.log('Testing publishable parity between TS and SQL...\n');

  const places = (await scriptSql`
    SELECT
      p.id, p.slug,
      p.name_en, p.name_ta,
      p.summary_en, p.summary_ta,
      p.body_en, p.body_ta,
      p.access_point IS NOT NULL AS has_access_point,
      p.access_status,
      p.confidence,
      p.season_start_month,
      p.season_end_month,
      p.cultural_status,
      p.narrative_score,
      p.last_verified_at,
      p.publish_site_coordinates,
      p.authored_by,
      p.reviewed_by,
      p.tamil_reviewed_by,
      (
        SELECT json_agg(json_build_object('grade', s.grade, 'url', s.url))
        FROM source s WHERE s.place_id = p.id
      ) AS sources,
      (
        SELECT json_agg(json_build_object('section', c.section, 'source_id', c.source_id))
        FROM claim c WHERE c.place_id = p.id
      ) AS claims,
      (
        SELECT json_agg(json_build_object('license', i.license, 'attribution', i.attribution))
        FROM image i WHERE i.place_id = p.id
      ) AS images
    FROM place p
    ORDER BY p.slug
  `) as PlaceRow[];

  let mismatches = 0;

  for (const row of places) {
    const input = rowToInput(row);
    const tsResult = publishable(input);

    const sqlResult = (await scriptSql`
      SELECT EXISTS (SELECT 1 FROM publishable_place WHERE id = ${row.id}) AS publishable
    `) as { publishable: boolean }[];
    const sqlOk = sqlResult[0]?.publishable ?? false;

    const tsOk = tsResult.ok;

    if (tsOk !== sqlOk) {
      mismatches++;
      console.log(`❌ MISMATCH: ${row.slug}`);
      console.log(`   TS:  ${tsOk ? 'PASS' : 'FAIL'} ${tsResult.ok ? '' : tsResult.reasons.join('; ')}`);
      console.log(`   SQL: ${sqlOk ? 'PASS' : 'FAIL'}`);
    } else if (!tsOk) {
      console.log(`⚠️  Both FAIL: ${row.slug}`);
      console.log(`   TS:  ${tsResult.reasons.join('; ')}`);
      console.log(`   SQL: FAIL`);
    } else {
      console.log(`✅ ${row.slug}`);
    }
  }

  // Also check for places in publishable_place that don't exist in place (should be 0)
  const extra = (await scriptSql`
    SELECT pp.id FROM publishable_place pp
    LEFT JOIN place p ON p.id = pp.id
    WHERE p.id IS NULL
  `) as { id: string }[];
  if (extra.length > 0) {
    console.log(`\n⚠️  ${extra.length} publishable_place rows have no matching place row`);
    mismatches += extra.length;
  }

  console.log(`\n${mismatches === 0 ? '✅' : '❌'} Parity test ${mismatches === 0 ? 'PASSED' : `FAILED (${mismatches} mismatches)`}`);

  if (mismatches > 0) process.exitCode = 1;
  await closeScriptDb();
};

main().catch(async (err) => {
  console.error(err);
  await closeScriptDb();
  process.exit(1);
});