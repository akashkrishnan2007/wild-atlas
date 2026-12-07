import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CORRIDORS } from '../lib/taxonomy';

const root = process.cwd();
const failures: string[] = [];
const checked: string[] = [];

const exists = async (relative: string): Promise<boolean> => {
  try {
    await fs.access(path.join(root, relative));
    return true;
  } catch {
    return false;
  }
};

const requireFile = async (relative: string, label: string): Promise<void> => {
  const ok = await exists(relative);
  checked.push(label);
  if (!ok) failures.push(`${label}: missing ${relative}`);
};

const readText = async (relative: string): Promise<string> => {
  try {
    return await fs.readFile(path.join(root, relative), 'utf8');
  } catch {
    return '';
  }
};

const requiredScreens: Array<[string, string]> = [
  ['S1/S3 search entry and results', 'app/search/page.tsx'],
  ['S1 atlas explorer', 'app/map/page.tsx'],
  ['S6 dossier', 'app/place/[slug]/page.tsx'],
  ['S8 correction sheet', 'components/place/CorrectionModal.tsx'],
  ['S9 location explainer', 'app/location-permission/page.tsx'],
  ['S10 Telegram link', 'app/settings/telegram/page.tsx'],
  ['S15 alert settings', 'app/settings/alerts/page.tsx'],
  ['S16 saved places', 'app/saved/page.tsx'],
  ['S17 Trip Pack', 'app/trip-pack/page.tsx'],
  ['S18 offline shell', 'public/sw.js'],
  ['S19 method', 'app/method/page.tsx'],
];

const requiredApis = [
  'health',
  'taxonomy',
  'towns',
  'places',
  'places/[slug]',
  'search',
  'search/suggest',
  'nearby',
  'reach',
  'corrections',
  'telegram/link',
  'telegram/link/status',
  'telegram/unlink',
  'preferences',
  'trips',
  'trips/[tripId]',
  'trip/[corridor]/pack',
  'telegram/webhook',
  'cron/telegram',
  'cron/purge',
  'revalidate',
  'probe',
];

const main = async (): Promise<void> => {
  for (const [label, file] of requiredScreens) {
    await requireFile(file, label);
  }

  for (const api of requiredApis) {
    await requireFile(`app/api/${api}/route.ts`, `API ${api}`);
  }

  await requireFile('app/plans/page.tsx', 'commercial plans surface');
  await requireFile('app/privacy/page.tsx', 'privacy policy');
  await requireFile('app/offline/page.tsx', 'offline fallback page');
  await requireFile('app/design/tokens/page.tsx', 'Gate 0 token sheet');
  await requireFile('docs/PLAN-TRACEABILITY.md', 'plan traceability document');

  const layout = await readText('app/layout.tsx');
  checked.push('service worker registration');
  if (!layout.includes('ServiceWorkerRegister')) {
    failures.push('service worker registration: app/layout.tsx does not mount ServiceWorkerRegister');
  }

  const plans = await readText('app/plans/page.tsx');
  checked.push('commercial model copy');
  if (!plans.includes('399') || !plans.toLowerCase().includes('access data')) {
    failures.push('commercial model copy: /plans must state the ₹399 Trip Pack and access-data licence');
  }

  const sw = await readText('public/sw.js');
  checked.push('offline cache message handling');
  if (!sw.includes('CACHE_TRIP_PACK') || !sw.includes('EVICT_URLS')) {
    failures.push('offline cache: public/sw.js must handle CACHE_TRIP_PACK and EVICT_URLS');
  }

  for (const corridor of CORRIDORS) {
    const manifestPath = `public/packs/${corridor.slug}/manifest.json`;
    const ok = await exists(manifestPath);
    checked.push(`pack manifest ${corridor.slug}`);
    if (!ok) {
      failures.push(`pack manifest: missing ${manifestPath}`);
      continue;
    }
    const raw = await readText(manifestPath);
    if (raw.includes('"location"') || raw.includes('publish_site_coordinates')) {
      failures.push(`pack manifest ${corridor.slug}: contains a forbidden location key`);
    }
    try {
      const parsed = JSON.parse(raw) as {
        places?: string[];
        dossiers?: Array<{ slug?: string; jsonUrl?: string; bytes?: number; sha256?: string }>;
        matrix?: { url?: string; bytes?: number; sha256?: string };
      };
      if (!Array.isArray(parsed.places) || parsed.places.length === 0) {
        failures.push(`pack manifest ${corridor.slug}: places[] is empty`);
      }
      if (!Array.isArray(parsed.dossiers) || parsed.dossiers.length === 0) {
        failures.push(`pack manifest ${corridor.slug}: dossiers[] is empty`);
      } else {
        const manifestSlugs = [...(parsed.places ?? [])].sort().join(',');
        const dossierSlugs = parsed.dossiers
          .map((dossier) => dossier.slug)
          .filter((slug): slug is string => Boolean(slug))
          .sort()
          .join(',');
        if (manifestSlugs !== dossierSlugs) {
          failures.push(`pack manifest ${corridor.slug}: places[] and dossiers[].slug disagree`);
        }
      }

      const verifyAsset = async (
        label: string,
        asset: { url?: string; bytes?: number; sha256?: string } | undefined,
        expectedPrefix: string,
        requireHash = true,
      ): Promise<void> => {
        if (!asset?.url || typeof asset.bytes !== 'number' || (requireHash && !asset.sha256)) {
          failures.push(`pack manifest ${corridor.slug}: ${label} is missing url, bytes or sha256`);
          return;
        }
        if (!asset.url.startsWith(expectedPrefix)) {
          failures.push(
            `pack manifest ${corridor.slug}: ${label} must live under ${expectedPrefix}`,
          );
          return;
        }
        const relative = asset.url.replace(/^\//, '');
        let buffer: Buffer;
        try {
          buffer = await fs.readFile(path.join(root, 'public', relative));
        } catch {
          failures.push(`pack manifest ${corridor.slug}: ${label} file missing (${relative})`);
          return;
        }
        if (buffer.byteLength !== asset.bytes) {
          failures.push(
            `pack manifest ${corridor.slug}: ${label} is ${buffer.byteLength} B, manifest says ${asset.bytes} B`,
          );
          return;
        }
        if (asset.sha256) {
          const digest = createHash('sha256').update(buffer).digest('hex');
          if (digest !== asset.sha256) {
            failures.push(`pack manifest ${corridor.slug}: ${label} sha256 does not match`);
          }
        }
      };

      for (const dossier of parsed.dossiers ?? []) {
        await verifyAsset(
          `dossier ${dossier.slug ?? '(unknown)'}`,
          { url: dossier.jsonUrl, bytes: dossier.bytes, sha256: dossier.sha256 },
          `/packs/${corridor.slug}/`,
        );
      }
      await verifyAsset('matrix', parsed.matrix, `/packs/${corridor.slug}/`, false);
    } catch {
      failures.push(`pack manifest ${corridor.slug}: not valid JSON`);
    }
  }

  if (failures.length > 0) {
    console.error(`✗ plan check failed (${failures.length} of ${checked.length})\n`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
    return;
  }

  console.log(`✓ plan check passed: ${checked.length} plan surfaces present.`);
  console.log('  Screens S1–S19, API contracts, offline shell, plans, privacy and pack manifests.');
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
