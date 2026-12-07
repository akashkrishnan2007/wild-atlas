/**
 * Offline validation for the committed official-source evidence snapshot.
 *
 * CI should not depend on a district website being awake. This script proves
 * that the evidence file is complete, structurally valid, recent enough for
 * the 180-day review window, and aligned with the runtime registry.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { OFFICIAL_SOURCES } from '../lib/probe/registry';

const EVIDENCE_PATH = path.join(
  process.cwd(),
  'content',
  'sources',
  'official-evidence.json',
);

const MAX_AGE_DAYS = 180;

const evidenceSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string().datetime(),
  registry: z.string(),
  summary: z.object({
    total: z.number().int().nonnegative(),
    passed: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
  }),
  sources: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      registryUrl: z.string().url(),
      publisher: z.string().min(1),
      authority: z.enum(['government', 'tourism-board']),
      registryRetrievedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      checkedAt: z.string().datetime(),
      finalUrl: z.string().url().nullable(),
      httpStatus: z.number().int().nullable(),
      contentType: z.string().nullable(),
      bytes: z.number().int().nonnegative(),
      sha256: z.string().nullable(),
      textSha256: z.string().nullable(),
      ok: z.boolean(),
      markers: z.array(
        z.object({
          marker: z.string().min(1),
          found: z.boolean(),
        }),
      ),
      failures: z.array(z.string()),
      excerpt: z.string().nullable(),
    }),
  ),
});

const main = async (): Promise<void> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(EVIDENCE_PATH, 'utf8'));
  } catch (error) {
    console.error(
      `Missing or unreadable ${path.relative(process.cwd(), EVIDENCE_PATH)}.`,
    );
    console.error('Run `npm run sources:ingest` with network access.');
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
    return;
  }

  const result = evidenceSchema.safeParse(parsed);
  if (!result.success) {
    console.error('Evidence file does not match the schema:');
    for (const issue of result.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const evidence = result.data;
  const problems: string[] = [];
  const registryById = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));
  const seen = new Set<string>();

  if (evidence.summary.total !== OFFICIAL_SOURCES.length) {
    problems.push(
      `summary.total is ${evidence.summary.total}; registry has ${OFFICIAL_SOURCES.length}`,
    );
  }

  for (const source of evidence.sources) {
    if (seen.has(source.id)) problems.push(`duplicate evidence id: ${source.id}`);
    seen.add(source.id);

    const runtime = registryById.get(source.id);
    if (!runtime) {
      problems.push(`evidence id not in registry: ${source.id}`);
      continue;
    }
    if (source.registryUrl !== runtime.url) {
      problems.push(`${source.id}: evidence URL does not match registry URL`);
    }
    if (!source.ok) {
      problems.push(`${source.id}: last check failed (${source.failures.join('; ')})`);
    }
    if (source.httpStatus !== 200) {
      problems.push(`${source.id}: last HTTP status was ${source.httpStatus ?? 'none'}`);
    }
    for (const marker of runtime.expectedMarkers) {
      const match = source.markers.find((entry) => entry.marker === marker);
      if (!match?.found) {
        problems.push(`${source.id}: marker "${marker}" was not found`);
      }
    }
  }

  for (const source of OFFICIAL_SOURCES) {
    if (!seen.has(source.id)) problems.push(`registry source has no evidence: ${source.id}`);
  }

  const checkedAt = new Date(evidence.generatedAt).getTime();
  if (!Number.isFinite(checkedAt)) {
    problems.push('generatedAt is not a valid timestamp');
  } else {
    const ageDays = (Date.now() - checkedAt) / (24 * 60 * 60 * 1000);
    if (ageDays > MAX_AGE_DAYS) {
      problems.push(
        `evidence is ${Math.round(ageDays)} days old; refresh within ${MAX_AGE_DAYS} days`,
      );
    }
  }

  if (problems.length > 0) {
    console.error('Official source evidence failed validation:');
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('\nRun `npm run sources:ingest` with network access to refresh.');
    process.exitCode = 1;
    return;
  }

  console.log(
    `Official source evidence OK: ${evidence.summary.passed}/${evidence.summary.total} sources passed, checked ${evidence.generatedAt.slice(0, 10)}.`,
  );
};

void main();
