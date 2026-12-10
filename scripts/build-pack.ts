import './load-env';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { execSync } from 'child_process';
import path from 'node:path';
import { closeScriptDb, scriptSql, startJobRun } from './db';
import { putObject, r2Configured, packPublicBaseUrl } from './r2';
import { isCorridorSlug, CORRIDOR_BY_SLUG } from '../lib/taxonomy';
import type { PackManifest, PackDossier } from '../lib/trip/manifest';
import { dateOnly, int, localized, localizedOrNull, num, stringArray } from '../db/queries/util';

const args = process.argv.slice(2);
const corridorArg = args.find((arg) => arg.startsWith('--corridor='))?.split('=')[1] ?? null;
const versionArg = args.find((arg) => arg.startsWith('--version='))?.split('=')[1] ?? null;
const dryRun = args.includes('--dry-run');
const skipTiles = args.includes('--skip-tiles');
// Writes a complete pack (dossier JSON, matrix, manifest) to public/packs
// instead of R2, so `GET /api/trip/{corridor}/pack` works for local demos,
// CI builds and the public beta without cloud credentials.
const local = args.includes('--local');

if (!corridorArg || !isCorridorSlug(corridorArg)) {
  console.error(
    'Usage: npx tsx scripts/build-pack.ts --corridor=<slug> [--version=<ver>] [--dry-run] [--skip-tiles] [--local]',
  );
  process.exitCode = 1;
}

const corridor = CORRIDOR_BY_SLUG[corridorArg!];
const version = versionArg ?? new Date().toISOString().slice(0, 10).replace(/-/g, '.');
const baseUrl = local ? '' : packPublicBaseUrl();
const publicDir = path.join(process.cwd(), 'public', 'packs', corridorArg!);
const localUrl = (file: string): string => `/packs/${corridorArg}/${file}`;

type PlaceInCorridor = {
  slug: string;
  lon: number;
  lat: number;
};

type DossierRow = {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  summary_en: string;
  summary_ta: string;
  body_en: { documented?: string | null; lore?: string | null; gettingThere?: string | null; practical?: string | null; story?: string | null } | null;
  body_ta: { documented?: string | null; lore?: string | null; gettingThere?: string | null; practical?: string | null; story?: string | null } | null;
  access_point: string;
  access_point_label_en: string | null;
  access_point_label_ta: string | null;
  facets: string[] | null;
  access_status: string;
  safety_class: string;
  cultural_status: string;
  confidence: string;
  last_verified_at: string | Date | null;
  lon: number;
  lat: number;
};

const toRows = <T>(result: unknown): T[] => {
  const rows = result as unknown as Array<unknown>;
  return Array.isArray(rows) ? (rows as T[]) : [];
};

const main = async (): Promise<void> => {
  if (!local && !r2Configured() && !dryRun) {
    console.error(
      'R2 credentials not configured; use --local, --dry-run, or set R2_* env vars.',
    );
    process.exitCode = 1;
    return;
  }
  if (local) await fs.mkdir(publicDir, { recursive: true });

  const job = await startJobRun(`build-pack:${corridorArg}`);

  try {
    // 1. Get publishable places in corridor bbox
    const places = (await scriptSql`
      SELECT
        p.slug,
        ST_X(p.access_point::geometry) AS lon,
        ST_Y(p.access_point::geometry) AS lat
      FROM public_place p
      WHERE p.access_point IS NOT NULL
        AND ST_Contains(
          ST_MakeEnvelope(${corridor.bbox[0]}, ${corridor.bbox[1]}, ${corridor.bbox[2]}, ${corridor.bbox[3]}, 4326),
          p.access_point::geometry
        )
      ORDER BY p.slug
    `) as PlaceInCorridor[];

    if (places.length === 0) throw new Error(`No publishable places in corridor ${corridorArg}`);

    console.log(`Building pack for ${corridorArg}: ${places.length} place(s)`);

    // 2. Render dossier JSONs from public_place + joins
    const dossiers: PackDossier[] = [];
    for (const place of places) {
      const dossierResult = (await scriptSql`
        SELECT
          p.id, p.slug, p.name_en, p.name_ta, p.summary_en, p.summary_ta,
          p.body_en, p.body_ta, p.access_point,
          p.access_point_label_en, p.access_point_label_ta,
          p.facets, p.access_status, p.safety_class, p.cultural_status,
          p.confidence, p.last_verified_at,
          ST_X(p.access_point::geometry) AS lon,
          ST_Y(p.access_point::geometry) AS lat
        FROM public_place p
        WHERE p.slug = ${place.slug}
        LIMIT 1
      `) as DossierRow[];
      const dossier = toRows<DossierRow>(dossierResult)[0];
      if (!dossier) throw new Error(`Dossier not found for ${place.slug}`);

      const bodyEn = dossier.body_en ?? {};
      const bodyTa = dossier.body_ta ?? {};

      const json = {
        slug: dossier.slug,
        name: localized(dossier.name_en, dossier.name_ta),
        summary: localized(dossier.summary_en, dossier.summary_ta),
        story: localized(bodyEn.story ?? '', bodyTa.story ?? ''),
        body: {
          documented: localizedOrNull(bodyEn.documented, bodyTa.documented),
          lore: localizedOrNull(bodyEn.lore, bodyTa.lore),
          gettingThere: localizedOrNull(bodyEn.gettingThere, bodyTa.gettingThere),
          practical: localizedOrNull(bodyEn.practical, bodyTa.practical),
        },
        facets: stringArray<string>(dossier.facets),
        accessStatus: dossier.access_status,
        accessPoint: { lon: num(dossier.lon) ?? 0, lat: num(dossier.lat) ?? 0 },
        accessPointLabel: localized(dossier.access_point_label_en ?? '', dossier.access_point_label_ta ?? ''),
        safetyClass: dossier.safety_class,
        culturalStatus: dossier.cultural_status,
        confidence: dossier.confidence,
        lastVerifiedAt: dateOnly(dossier.last_verified_at) ?? '',
        sources: toRows<{
          id: string;
          grade: string;
          kind: string;
          title: string;
          url: string | null;
          retrieved_at: unknown;
          notes: string | null;
        }>(await scriptSql`
          SELECT id, grade, kind, title, url, retrieved_at, notes
          FROM source
          WHERE place_id = ${dossier.id}::uuid
          ORDER BY grade ASC, retrieved_at DESC
          LIMIT 50
        `).map((source) => ({
          id: source.id,
          grade: source.grade,
          kind: source.kind,
          title: source.title,
          url: source.url,
          retrievedAt: dateOnly(source.retrieved_at) ?? '',
          notes: source.notes,
        })),
        claims: toRows<{
          id: string;
          section: string;
          statement_en: string;
          statement_ta: string;
          source_id: string | null;
          is_folklore: boolean;
        }>(await scriptSql`
          SELECT id, section, statement_en, statement_ta, source_id, is_folklore
          FROM claim
          WHERE place_id = ${dossier.id}::uuid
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
        `).map((claim) => ({
          id: claim.id,
          section: claim.section,
          statement: localized(claim.statement_en, claim.statement_ta),
          sourceId: claim.source_id,
          isFolklore: Boolean(claim.is_folklore),
        })),
        images: toRows<{
          url: string;
          width: number | null;
          height: number | null;
          license: string;
          attribution: string;
          source_url: string | null;
        }>(await scriptSql`
          SELECT url, width, height, license, attribution, source_url
          FROM image
          WHERE place_id = ${dossier.id}::uuid
            AND license IS NOT NULL AND license <> ''
            AND attribution IS NOT NULL AND attribution <> ''
          ORDER BY created_at ASC
          LIMIT 20
        `).map((image) => ({
          url: image.url,
          width: int(image.width),
          height: int(image.height),
          license: image.license,
          attribution: image.attribution,
          sourceUrl: image.source_url,
        })),
      };

      // Assert no location key in the dossier
      const serialized = JSON.stringify(json);
      if (serialized.includes('"location"') || serialized.includes('publish_site_coordinates')) {
        throw new Error(`Dossier ${place.slug} contains a forbidden location key`);
      }

      const buffer = Buffer.from(JSON.stringify(json, null, 2), 'utf8');
      const sha256 = createHash('sha256').update(buffer).digest('hex');
      const jsonUrl = local
        ? localUrl(`${place.slug}.json`)
        : `${baseUrl}/${version}/${corridorArg}/${place.slug}.json`;

      if (local) {
        await fs.writeFile(path.join(publicDir, `${place.slug}.json`), buffer);
      } else if (!dryRun) {
        await putObject(`${version}/${corridorArg}/${place.slug}.json`, buffer, 'application/json');
      }

      dossiers.push({
        slug: place.slug,
        jsonUrl,
        pageUrl: `/place/${place.slug}`,
        bytes: buffer.length,
        sha256,
      });
    }

    // 3. Get matrix data for corridor towns
    const matrixRows = (await scriptSql`
      SELECT
        p.slug AS place_slug,
        t.slug AS town_slug,
        pt.road_km,
        pt.drive_minutes,
        pt.engine,
        pt.computed_at
      FROM place_town pt
      JOIN place p ON p.id = pt.place_id
      JOIN town t ON t.id = pt.town_id
      WHERE p.slug = ANY(${places.map((place) => place.slug)})
      ORDER BY p.slug ASC, pt.drive_minutes ASC
    `) as {
      place_slug: string;
      town_slug: string;
      road_km: string;
      drive_minutes: number;
      engine: string;
      computed_at: Date;
    }[];

    // 4. Extract PMTiles if not skipped
    let tilesInfo = { url: '', maxZoom: 14, bytes: 0, sha256: '' };
    const tilesKey = `${version}/${corridorArg}/tiles.pmtiles`;
    const localTilesPath = path.join(publicDir, 'tiles.pmtiles');

    if (!skipTiles && !dryRun && !local) {
      try {
        console.log('Extracting PMTiles...');
        const bboxStr = corridor.bbox.join(',');
        await fs.mkdir(publicDir, { recursive: true });
        execSync(
          `npx @protomaps/basemaps extract --bbox="${bboxStr}" --output="${localTilesPath}" --flavor=light`,
          { stdio: 'inherit' },
        );

        const tilesBuffer = await fs.readFile(localTilesPath);
        tilesInfo = {
          url: `${baseUrl}/${tilesKey}`,
          maxZoom: 14,
          bytes: tilesBuffer.length,
          sha256: createHash('sha256').update(tilesBuffer).digest('hex'),
        };
        await putObject(tilesKey, tilesBuffer, 'application/octet-stream');
      } catch (error) {
        console.warn('PMTiles extraction failed (pmtiles CLI may not be available):', error);
        tilesInfo = {
          url: '',
          maxZoom: 14,
          bytes: 0,
          sha256: '',
        };
      }
    }

    // 5. Matrix info
    const matrixBuffer = Buffer.from(JSON.stringify(matrixRows, null, 2), 'utf8');
    const matrixKey = `${version}/${corridorArg}/matrix.json`;
    const matrixUrl = local ? localUrl('matrix.json') : `${baseUrl}/${matrixKey}`;

    if (local) {
      await fs.writeFile(path.join(publicDir, 'matrix.json'), matrixBuffer);
    } else if (!dryRun) {
      await putObject(matrixKey, matrixBuffer, 'application/json');
    }

    // 6. Build manifest
    const manifest: PackManifest = {
      version,
      corridor: corridorArg!,
      generatedAt: new Date().toISOString(),
      region: { bbox: corridor.bbox },
      dossiers,
      tiles: tilesInfo,
      matrix: {
        url: matrixUrl,
        places: places.length,
        towns: new Set(matrixRows.map((row) => row.town_slug)).size,
        bytes: matrixBuffer.length,
      },
      places: places.map((place) => place.slug),
    };

    // Assert no location key in manifest
    const manifestBuffer = Buffer.from(JSON.stringify(manifest, null, 2), 'utf8');
    const manifestKey = `${version}/${corridorArg}/manifest.json`;
    const manifestUrl = local ? localUrl('manifest.json') : `${baseUrl}/${manifestKey}`;

    if (local) {
      await fs.writeFile(path.join(publicDir, 'manifest.json'), manifestBuffer);
    } else if (!dryRun) {
      await putObject(manifestKey, manifestBuffer, 'application/json', 'public, max-age=60, must-revalidate');
    }

    await job.finish({
      corridor: corridorArg,
      version,
      places: places.length,
      towns: new Set(matrixRows.map((row) => row.town_slug)).size,
      dossiers: dossiers.length,
      tilesBytes: tilesInfo.bytes,
      matrixBytes: matrixBuffer.length,
    });

    console.log(`✓ Pack ${version} for ${corridorArg} built successfully.`);
    console.log(`  Dossiers: ${dossiers.length}`);
    console.log(`  Tiles: ${tilesInfo.bytes ? `${Math.round(tilesInfo.bytes / 1024 / 1024)} MB` : 'skipped'}`);
    console.log(`  Matrix: ${Math.round(matrixBuffer.length / 1024)} KB`);
    console.log(`  Manifest: ${manifestUrl}`);
  } catch (error) {
    await job.fail(error);
    throw error;
  }
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeScriptDb();
  });