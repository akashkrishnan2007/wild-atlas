import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { closeScriptDb, scriptDb } from './db';
import { places } from '../content/places';
import { towns } from '../content/towns';
import { haversineMeters, metresToKm } from '../lib/geo';
import type { PlaceSeed } from '../content/define';
import {
  claim,
  image,
  place,
  source,
  town,
  verificationEvent,
} from '../db/schema';

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
};

const contentHash = (seed: PlaceSeed): string =>
  createHash('sha256').update(stableStringify(seed)).digest('hex');

const body = (seed: PlaceSeed, lang: 'en' | 'ta') => ({
  story: seed.story[lang],
  documented: seed.body.documented[lang],
  lore: seed.body.lore?.[lang] ?? null,
  gettingThere: seed.body.gettingThere?.[lang] ?? null,
  practical: seed.body.practical?.[lang] ?? null,
});

const numeric = (value: number | null | undefined, scale: number): string | null =>
  value == null ? null : value.toFixed(scale);

const placeValues = (seed: PlaceSeed, hash: string) => ({
  slug: seed.slug,
  nameEn: seed.name.en,
  nameTa: seed.name.ta,
  nameVariants: seed.nameVariants,
  summaryEn: seed.summary.en,
  summaryTa: seed.summary.ta,
  bodyEn: body(seed, 'en'),
  bodyTa: body(seed, 'ta'),
  location: `SRID=4326;POINT(${seed.location.lon} ${seed.location.lat})`,
  accessPoint: `SRID=4326;POINT(${seed.accessPoint.lon} ${seed.accessPoint.lat})`,
  accessPointLabelEn: seed.accessPointLabel.en,
  accessPointLabelTa: seed.accessPointLabel.ta,
  facets: seed.facets,
  accessStatus: seed.accessStatus,
  seasonStartMonth: seed.seasonStartMonth ?? null,
  seasonEndMonth: seed.seasonEndMonth ?? null,
  accessOpens: seed.accessOpens ? `${seed.accessOpens}:00` : null,
  accessCloses: seed.accessCloses ? `${seed.accessCloses}:00` : null,
  closedDays: seed.closedDays ?? null,
  permitRequired: seed.permitRequired,
  permitNoteEn: seed.permitNote?.en ?? null,
  permitNoteTa: seed.permitNote?.ta ?? null,
  nightDrivingBanned: seed.nightDrivingBanned,
  safetyClass: seed.safetyClass,
  culturalStatus: seed.culturalStatus,
  carryingCapacityNoteEn: seed.carryingCapacityNote?.en ?? null,
  carryingCapacityNoteTa: seed.carryingCapacityNote?.ta ?? null,
  lastMileSurface: seed.lastMile.surface,
  lastMileKm: numeric(seed.lastMile.km, 1),
  lastMileMinutes: seed.lastMile.minutes,
  lastMileNoteEn: seed.lastMile.note?.en ?? null,
  lastMileNoteTa: seed.lastMile.note?.ta ?? null,
  confidence: seed.confidence,
  obscurityScore: numeric(seed.obscurityScore, 3),
  narrativeScore: numeric(seed.narrativeScore, 3),
  risingScore: numeric(seed.risingScore, 3),
  publishSiteCoordinates: seed.publishSiteCoordinates,
  authoredBy: seed.authoredBy,
  reviewedBy: seed.reviewedBy,
  tamilReviewedBy: seed.tamilReviewedBy,
  lastVerifiedAt: seed.lastVerifiedAt,
  contentHash: hash,
});

const seedPlace = async (
  tx: Parameters<Parameters<typeof scriptDb.transaction>[0]>[0],
  seed: PlaceSeed,
): Promise<'inserted' | 'updated' | 'unchanged'> => {
  const hash = contentHash(seed);
  const existing = await tx.execute(sql`
    SELECT id, content_hash
    FROM place
    WHERE slug = ${seed.slug}
    LIMIT 1
  `);
  const rows = existing as unknown as Array<{ id: string; content_hash: string | null }>;
  const current = rows[0];

  if (current && current.content_hash === hash) {
    return 'unchanged';
  }

  const values = placeValues(seed, hash);
  let placeId: string;
  let outcome: 'inserted' | 'updated';

  if (current) {
    const updated = await tx
      .update(place)
      .set(values)
      .where(sql`${place.id} = ${current.id}`)
      .returning({ id: place.id });
    placeId = updated[0]!.id;
    outcome = 'updated';
  } else {
    const inserted = await tx.insert(place).values(values).returning({ id: place.id });
    placeId = inserted[0]!.id;
    outcome = 'inserted';
  }

  await tx.delete(claim).where(sql`${claim.placeId} = ${placeId}`);
  await tx.delete(source).where(sql`${source.placeId} = ${placeId}`);
  await tx.delete(image).where(sql`${image.placeId} = ${placeId}`);

  const sourceRows = await tx
    .insert(source)
    .values(
      seed.sources.map((entry) => ({
        placeId,
        key: entry.key,
        grade: entry.grade,
        kind: entry.kind,
        title: entry.title,
        url: entry.url ?? null,
        retrievedAt: entry.retrievedAt,
        notes: entry.notes ?? null,
      })),
    )
    .returning({ id: source.id, key: source.key });

  const sourceIds = new Map(sourceRows.map((row) => [row.key, row.id]));

  await tx.insert(claim).values(
    seed.claims.map((entry) => ({
      placeId,
      sourceId: entry.sourceKey ? sourceIds.get(entry.sourceKey) ?? null : null,
      section: entry.section,
      statementEn: entry.en,
      statementTa: entry.ta,
      isFolklore: entry.isFolklore,
    })),
  );

  if (seed.images.length > 0) {
    await tx.insert(image).values(
      seed.images.map((entry) => ({
        placeId,
        url: entry.url,
        width: entry.width ?? null,
        height: entry.height ?? null,
        license: entry.license,
        attribution: entry.attribution,
        sourceUrl: entry.sourceUrl ?? null,
      })),
    );
  }

  await tx.insert(verificationEvent).values({
    placeId,
    outcome: 'CONFIRMED',
    verifiedAt: new Date(`${seed.lastVerifiedAt}T12:00:00.000Z`),
    verifiedBy: seed.reviewedBy,
    note: `seeded from content/places/${seed.slug}.ts`,
  });

  return outcome;
};

const seedTowns = async (
  tx: Parameters<Parameters<typeof scriptDb.transaction>[0]>[0],
): Promise<void> => {
  for (const entry of towns) {
    const values = {
      slug: entry.slug,
      nameEn: entry.name.en,
      nameTa: entry.name.ta,
      location: `SRID=4326;POINT(${entry.location.lon} ${entry.location.lat})`,
      population: entry.population,
      elevationM: entry.elevationM,
      stayCount: entry.stayCount,
      characterEn: entry.character.en,
      characterTa: entry.character.ta,
      services: entry.services,
      roadIn: entry.roadIn,
      seasonalRisk: entry.seasonalRisk,
      isGateway: entry.isGateway,
      state: entry.state,
      carryingCapacityNoteEn: entry.carryingCapacityNote?.en ?? null,
      carryingCapacityNoteTa: entry.carryingCapacityNote?.ta ?? null,
      lastVerifiedAt: entry.lastVerifiedAt,
    };

    await tx
      .insert(town)
      .values(values)
      .onConflictDoUpdate({ target: town.slug, set: values });
  }
};

const seedSyntheticMatrix = async (
  tx: Parameters<Parameters<typeof scriptDb.transaction>[0]>[0],
  seed: PlaceSeed,
  placeId: string,
): Promise<number> => {
  await tx.execute(sql`
    DELETE FROM place_town
    WHERE place_id = ${placeId}
      AND engine = 'seed-haversine-v1'
  `);

  const candidates = towns.filter(
    (entry) =>
      entry.stayCount >= 3 &&
      entry.services.includes('FUEL') &&
      (entry.roadIn === 'PAVED' || entry.roadIn === 'GHAT'),
  );

  let written = 0;
  for (const entry of candidates) {
    const crowM = haversineMeters(seed.accessPoint, entry.location);
    const roadKm = metresToKm(crowM * 1.35);
    const driveMinutes = Math.max(5, Math.ceil((roadKm / 35) * 60));

    const result = await tx.execute(sql`
      INSERT INTO place_town (
        place_id, town_id, road_km, drive_minutes, engine, computed_at
      )
      SELECT ${placeId}, t.id, ${roadKm}, ${driveMinutes},
             'seed-haversine-v1', now()
      FROM town t
      WHERE t.slug = ${entry.slug}
      ON CONFLICT (place_id, town_id) DO NOTHING
      RETURNING place_id
    `);
    const rows = result as unknown as Array<unknown>;
    if (Array.isArray(rows) && rows.length > 0) written += 1;
  }

  return written;
};

const main = async (): Promise<void> => {
  const startedAt = Date.now();
  const summary = {
    inserted: 0,
    updated: 0,
    unchanged: 0,
    towns: towns.length,
    matrixRows: 0,
  };

  await scriptDb.transaction(async (tx) => {
    await seedTowns(tx);

    for (const seed of places) {
      const outcome = await seedPlace(tx, seed);
      summary[outcome] += 1;

      const rows = await tx.execute(sql`
        SELECT id FROM place WHERE slug = ${seed.slug} LIMIT 1
      `);
      const placeRows = rows as unknown as Array<{ id: string }>;
      const placeId = placeRows[0]?.id;
      if (!placeId) throw new Error(`place ${seed.slug} disappeared during seed`);

      summary.matrixRows += await seedSyntheticMatrix(tx, seed, placeId);
    }
  });

  console.log(
    `seeded ${places.length} place(s): ${summary.inserted} inserted, ` +
      `${summary.updated} updated, ${summary.unchanged} unchanged; ` +
      `${summary.towns} town(s); ${summary.matrixRows} synthetic matrix row(s) in ` +
      `${Date.now() - startedAt} ms`,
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
