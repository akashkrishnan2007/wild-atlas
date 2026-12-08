# Wild Atlas — Implementation Status

**Snapshot date:** 8 December 2026
**Environment checked:** local Next.js 15.5.29 production build + local Postgres
**Verdict:** credible small-corpus prototype, not a 150-place catalogue and not
an independently field-audited guide.

---

## 1. What is actually live

| Measure | Value | Source of truth |
|---|---:|---|
| Published dossiers | 32 | `public_place` |
| Base towns with drive-time routes | 19 | `place_town` |
| Town rows in the registry | 22 | `town` |
| Recorded sources | 69 | `source` |
| Sources graded A or B | 65 | `source.grade` |
| Mapped claims | 99 | `claim` |
| Town-to-place routes | 608 | `place_town` |
| Permit-required places | 15 | `public_place.permit_required` |
| Latest source review | 2026-12-06 | `public_place.last_verified_at` |
| Official pages in evidence registry | 10 / 10 passing | `content/sources/official-evidence.json` |

The landing page reads these counts at request time. The corpus is intentionally
small; the honesty strip says “Not 150. These exact ones.” Three town rows in
the registry are not routed to a published place, so the ledger counts the 19
towns that actually carry drive-time routes rather than the 22 registry rows.

All 32 published dossiers have confidence `SOURCED`. That means the practical
claims have published sources and a dated desk review. It does **not** mean a
field visit, an independent audit, or a guarantee that a gate is open today.

---

## 2. Working surfaces

- `/` — server-rendered editorial landing page with the live ledger, featured
  dossiers, access board, corridor links and method statement.
- `/map` — atlas explorer with published dossiers and an unverified-pin probe.
- `/search` — intent-aware search with bilingual facets, drive times and a hard
  region guard.
- `/place/[slug]` — dossier with separated destination/access point, source
  table, claim evidence, map and hidden-spot leads.
- `/method` — publication rules and confidence vocabulary.
- `/trip-pack` — cached dossier/drive-time packet with a cold-start offline
  path and an explicit scope note.
- `/saved` — local bookmarks.
- `/plans` — the commercial model: free dossiers, planned ₹399/year Trip Pack,
  access-data licensing, no placement.
- `/privacy` — what the build actually stores, in plain language.
- `/offline` — service-worker fallback for a route that was never packed.
- `/_design/tokens` — Gate 0 token sheet (rewritten to `/design/tokens`).
- `/api/search`, `/api/probe`, `/api/health` and the existing place/town APIs.

---

## 3. Fixes completed in this pass

### Review defects

- **Taxonomy 500 fixed.** Corridor counting no longer binds a JavaScript array
  into Drizzle SQL; `countCorridorPoints` counts in JS. Live counts:
  Valparai 6, Anaikatti 4, Topslip 6.
- **Search relevance fixed.** Generic categories are treated as facets, not
  destinations. Drive-time filtering applies only when a town is explicitly
  named. Specific destinations are geocoded once, checked with `inRegion`, and
  rejected with `OUT_OF_REGION` when outside the perimeter.
- **“Verified” overclaim removed** from place pages, cards, search, saved,
  alerts, Telegram copy and map text. The vocabulary is now `SOURCED`,
  `PARTIAL`, `UNVERIFIED`; “Sourced” and “desk review” are used in the UI.
- **Broken citation fixed.** The Siruvani dossier now cites the official
  Coimbatore district page, and its claims match the evidence.
- **SSR first paint fixed.** `/` is `force-dynamic` and renders real stats and
  dossier names on the server. It no longer shows zero places before hydration.

### Provenance pipeline

- `lib/probe/registry.ts` now declares `expectedMarkers` for all 10 official
  pages.
- `scripts/ingest-official-sources.ts` fetches each page, follows redirects,
  checks HTTP status, content type, body size and markers, extracts readable
  body text, records SHA-256 hashes and writes
  `content/sources/official-evidence.json`.
- `scripts/check-official-sources.ts` validates the committed snapshot offline
  against the registry, requires all markers and HTTP 200, and fails when the
  snapshot is older than 180 days.
- Current result: **10/10 sources passed**, checked 2026-12-06.

### Unverified-pin probe

- New `GET /api/probe?lat=&lon=&name=` route with validation, rate limiting and
  15-minute caching.
- Evidence adapters for OSM (with Overpass fallback), Wikipedia EN/TA (10 km
  cap), official government pages and the nearest catalogue dossier/town.
- Siruvani live check: candidate “Siruvani Waterfalls”, `CORROBORATED`, six
  evidence items, no fabricated access hint.
- Map clicks on blank/unverified locations open `SpotProbePanel`, always
  labelled unverified.

### Map, analytics and publication contract

- **PMTiles basemap is wired.** `components/map/MapCanvas.tsx` now builds a
  Protomaps vector style from `NEXT_PUBLIC_PMTILES_URL` through the `pmtiles://`
  protocol. When the variable is unset, the map keeps the OSM raster fallback,
  so a fresh clone still renders. Glyphs and sprites default to
  `https://protomaps.github.io/basemaps-assets`; the CSP now allows that origin.
- **PostHog is opt-in.** No analytics script loads by default. A consent banner
  appears only when `NEXT_PUBLIC_POSTHOG_KEY` is configured; after “Allow”, the
  app sends route-only page views with autocapture, session recording and person
  profiles disabled. Settings can turn it off again. Search text, query strings
  and coordinates are never sent.
- **Publishing contract runs without a database.** `check:content` now calls the
  same `publishable()` predicate used by the `public_place` view, so CI enforces
  the bilingual, access-point, source, claim and image rules even when Postgres
  is unavailable. `check:publishable` still proves TypeScript/SQL parity.

### Offline honesty

- Removed “Works in airplane mode”, “No cellular connection required”,
  “0 KB network required”, “Survives offline reload” and the hard-coded gate
  window from the trip pack.
- Added a real service worker (`public/sw.js`). A finished pack now caches the
  dossier pages, their Next.js chunks and the offline fallback, so a downloaded
  dossier reopens after a cold start. The pack reports “cold start ready” only
  when that cache succeeded.
- Map tiles are cached only as the reader pans the map online. There is no bulk
  tile download. The basemap reads a configured PMTiles extract, but no extract
  is committed, so an unviewed area is still blank offline; the UI says so.
- The saved page now says bookmarks are local storage and clearing site data
  removes them.

### Engineering hygiene

- `vitest.config.ts` added and `npm test` wired up. 78 unit tests across 10 files
  pass.
- CI workflow added at `.github/workflows/ci.yml`: lint, typecheck, unit tests,
  content checks, banned-copy checks, evidence check, plan-coverage check and
  production build.
- `npm run check:plan` verifies the S1–S19 routes, API contracts, plans/privacy
  surfaces, service-worker cache messages and all three committed pack
  manifests.
- ESLint now ignores generated build output, vendored map assets and legacy
  one-off scripts. `npm run lint` exits 0.
- Stale Playwright home test replaced with a landing/SSR/atlas test; social and
  hidden-spot tests updated from “verified places” to “published dossiers”.
- First-time Trip Pack declarations no longer 500. `POST /api/trips` creates
  the `device` row before the foreign-key insert, and the client suppresses
  only an expected 409. `verify-offline-pack.spec.ts` asserts the 200/201
  response before checking the cold-start cache.
- `npx tsc --noEmit` and `npm run build` pass.

---

## 4. What this build does not claim

- **Not 150 places.** The corpus is 32. New dossiers need real sources and a
  review date; they are not generated to inflate a count.
- **Not independently verified.** “Sourced” is a desk review of published
  material. No field audit, no live gate confirmation, no guarantee of access.
- **Not fully offline.** Downloaded dossiers and drive times reopen after a cold
  start, but only map tiles already viewed online are available. Search, live
  alerts, corrections and an unpacked route still need a connection.
- **Not a live traffic or weather service.** Drive times are precomputed matrix
  values; they are planning estimates.
- **Not a general-purpose search engine.** Commercial/civic queries are
  rejected, and out-of-region destinations are refused rather than half-answered.
- **Not the old Vercel deployment.** Early notes point at
  `urimaiguide-ten.vercel.app`; that URL now serves an unrelated project.

---

## 5. Local runbook

1. Install dependencies: `npm ci`.
2. Create `.env.local` with at least:

   ```dotenv
   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/wildatlas
   ```

   Use `127.0.0.1`, not `localhost`, if your shell resolves `localhost` to a
   different port or a stale IPv6 listener.

   Optionally set `NEXT_PUBLIC_PMTILES_URL` to a PMTiles extract (for example an
   R2 object URL) to use the Protomaps vector basemap. Leave it empty for the OSM
   raster fallback.

3. Apply the schema and seed: `npm run db:push && npm run db:seed`.
4. If a Vercel-pulled `.env.production.local` exists, check it before running
   `npm start`. Pulled files often contain `[SENSITIVE]` placeholders instead of
   real values; those placeholders poison runtime env parsing and make the app
   fall back to the placeholder database name. Move the redacted file aside
   (`.env.production.local.redacted`) and let `.env.local` supply local values.
   A `DATABASE_URL` already exported by your shell also wins over `.env.local`,
   so unset it or start with an explicit URL, e.g.
   `$env:DATABASE_URL='postgres://postgres:wildatlas@127.0.0.1:5432/wildatlas'`
   in PowerShell. `ECONNREFUSED`/503 on `npm start` usually means the shell
   value points at the wrong port.
5. Start: `npm run dev` (http://localhost:3000) or `npm run build && npm start`.
6. Verify: `npm test`, `npm run lint`, `npx tsc --noEmit`,
   `npm run check:sources`, `npm run check:plan`, `npm run build`.

### Rebuild the local Trip Packs

The three corridor packs are committed under `public/packs/` so the paid
utility works without R2 credentials. After changing access data or a dossier,
rebuild them against a seeded database:

```powershell
$env:DATABASE_URL='postgres://postgres:wildatlas@127.0.0.1:5432/wildatlas'
foreach ($c in @('coimbatore-valparai','coimbatore-anaikatti','coimbatore-topslip')) {
  npx tsx scripts/build-pack.ts --corridor=$c --local
}
npm run check:plan
```

The command writes dossier JSON, `matrix.json` and `manifest.json` per
corridor. It refuses to include a `location` key. `npm run check:plan` checks
the committed manifests, dossier byte sizes and SHA-256 hashes.

### Refresh official-source evidence

```bash
npm run sources:ingest        # network required; writes the snapshot
npm run sources:ingest -- --check   # report only, no write
npm run check:sources         # offline validation used by CI
```

Ingestion exits non-zero when a page fails or a marker disappears. Inspect the
diff in `content/sources/official-evidence.json`, then commit it with the
registry change that explains it.

### Playwright

The specs under `playwright-test/` expect a running production server at
`http://localhost:3000` with a seeded database. All 7 pass locally, including
`verify-offline-pack.spec.ts`, which downloads a pack, asserts the fresh-device
trip declaration returns 200/201, then opens a dossier with the network
disabled. They are not part of the default CI job because several depend on
external social/media services. Run them manually when touching the map, probe,
Trip Pack or social panels.

---

## 6. Next work, in priority order

1. Add more dossiers only where a real official source and a review date exist.
2. Test the Telegram link, digest, live location, feedback and stop flow on a
   real phone; the code paths exist but were not verified on-device this pass.
3. Commit a PMTiles corridor extract and a bulk-tile download path if the map
   half of S18 must work without prior viewing. The basemap already reads
   `NEXT_PUBLIC_PMTILES_URL`, but no extract is committed and tiles remain
   view-cached.
4. Add payment, invoicing and entitlement work before charging the planned
   ₹399/year; the beta currently takes no money.
5. Expand the official-source registry beyond Coimbatore district and ATR when
   new dossiers need it; re-run ingestion and commit the evidence diff.
6. Add a small fixture database or API mocks so map/probe Playwright tests can
   run in CI without external services.
7. Replace remaining best-effort social discovery with clearly labelled,
   rate-limited adapters; never present those leads as dossiers.
