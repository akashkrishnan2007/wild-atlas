/**
 * Fetch every curated official source, check that the page still exists and
 * still contains the identity markers we rely on, then write an evidence
 * snapshot.
 *
 * This is deliberately a verification pipeline, not a scraper that invents
 * facts. It records what the government page actually served, when it was
 * fetched, and a hash a reviewer can use to detect silent changes.
 *
 * Usage:
 *   npm run sources:ingest            # fetch, write evidence, fail on errors
 *   npm run sources:ingest -- --check # fetch, report, do not write
 *   npm run sources:ingest -- --allow-failures
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { OFFICIAL_SOURCES } from '../lib/probe/registry';
import { htmlToText, oneLine, structuredText } from '../lib/probe/html';

const EVIDENCE_PATH = path.join(
  process.cwd(),
  'content',
  'sources',
  'official-evidence.json',
);

type MarkerResult = { marker: string; found: boolean };

export type SourceEvidence = {
  id: string;
  title: string;
  registryUrl: string;
  publisher: string;
  authority: 'government' | 'tourism-board';
  registryRetrievedAt: string;
  checkedAt: string;
  finalUrl: string | null;
  httpStatus: number | null;
  contentType: string | null;
  bytes: number;
  sha256: string | null;
  textSha256: string | null;
  ok: boolean;
  markers: MarkerResult[];
  failures: string[];
  excerpt: string | null;
};

const USER_AGENT =
  'WildAtlasSourceCheck/1.0 (+https://wildatlas.app; editorial source verification)';

const sha256 = (value: string): string =>
  createHash('sha256').update(value, 'utf8').digest('hex');

const excerptFor = (text: string, markers: string[]): string | null => {
  const lower = text.toLowerCase();
  for (const marker of markers) {
    const index = lower.indexOf(marker.toLowerCase());
    if (index < 0) continue;
    const start = Math.max(0, index - 160);
    return oneLine(text.slice(start, index + 420), 420);
  }
  return text.length > 0 ? oneLine(text.slice(0, 320), 320) : null;
};

const checkSource = async (
  source: (typeof OFFICIAL_SOURCES)[number],
): Promise<SourceEvidence> => {
  const checkedAt = new Date().toISOString();
  const failures: string[] = [];

  let response: Response | null = null;
  let html = '';

  try {
    response = await fetch(source.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(25_000),
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      },
    });
    html = await response.text();
  } catch (error) {
    failures.push(`fetch: ${error instanceof Error ? error.message : String(error)}`);
  }

  const contentType = response?.headers.get('content-type') ?? null;
  const httpStatus = response?.status ?? null;

  if (response && response.status !== 200) {
    failures.push(`http: expected 200, received ${response.status}`);
  }
  if (contentType && !contentType.toLowerCase().includes('html')) {
    failures.push(`content-type: expected HTML, received ${contentType}`);
  }
  if (html.length < 1_000) {
    failures.push(`body: expected at least 1000 bytes, received ${html.length}`);
  }

  const fullText = html.length > 0 ? htmlToText(html) : '';
  const bodyText = html.length > 0 ? structuredText(html, 6_000) : '';
  const readable = `${fullText}\n${bodyText}`;
  const markers = source.expectedMarkers.map((marker) => ({
    marker,
    found: readable.toLowerCase().includes(marker.toLowerCase()),
  }));
  for (const marker of markers) {
    if (!marker.found) failures.push(`marker missing: ${marker.marker}`);
  }

  return {
    id: source.id,
    title: source.title,
    registryUrl: source.url,
    publisher: source.publisher,
    authority: source.authority,
    registryRetrievedAt: source.retrievedAt,
    checkedAt,
    finalUrl: response?.url ?? null,
    httpStatus,
    contentType,
    bytes: Buffer.byteLength(html, 'utf8'),
    sha256: html.length > 0 ? sha256(html) : null,
    textSha256: readable.length > 0 ? sha256(readable) : null,
    ok: failures.length === 0,
    markers,
    failures,
    excerpt:
      bodyText.length > 0
        ? excerptFor(bodyText, source.expectedMarkers)
        : fullText.length > 0
          ? excerptFor(fullText, source.expectedMarkers)
          : null,
  };
};

const main = async (): Promise<void> => {
  const checkOnly = process.argv.includes('--check');
  const allowFailures = process.argv.includes('--allow-failures');

  console.log(
    `Checking ${OFFICIAL_SOURCES.length} official sources${checkOnly ? ' (check only)' : ''}…`,
  );

  const results: SourceEvidence[] = [];
  for (const source of OFFICIAL_SOURCES) {
    const result = await checkSource(source);
    results.push(result);
    const status = result.ok ? 'PASS' : 'FAIL';
    const markerText = result.markers
      .map((marker) => `${marker.found ? '✓' : '✗'} ${marker.marker}`)
      .join(' · ');
    console.log(
      `  ${status}  ${result.id.padEnd(24)} ${result.httpStatus ?? '---'}  ${result.bytes} B  ${markerText}`,
    );
    for (const failure of result.failures) console.log(`        ${failure}`);
  }

  const passed = results.filter((result) => result.ok).length;
  const failed = results.length - passed;
  const summary = {
    version: 1,
    generatedAt: new Date().toISOString(),
    registry: 'lib/probe/registry.ts',
    summary: { total: results.length, passed, failed },
    sources: results,
  };

  if (!checkOnly) {
    await mkdir(path.dirname(EVIDENCE_PATH), { recursive: true });
    await writeFile(EVIDENCE_PATH, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
    console.log(`Wrote ${path.relative(process.cwd(), EVIDENCE_PATH)}`);
  }

  console.log(`\n${passed}/${results.length} sources passed.`);
  if (failed > 0 && !allowFailures) {
    process.exitCode = 1;
  }
};

void main();
