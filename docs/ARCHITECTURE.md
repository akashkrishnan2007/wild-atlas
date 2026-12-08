# Wild Atlas — Architecture

**Last updated:** 7 December 2026
**Scope:** the code in this repository, not the original build plan.

Wild Atlas is a sourced access-intelligence prototype for Coimbatore district and
the Western Ghats within roughly 60 km of the city. It publishes **dossiers, not
pins**: each record separates the destination from the access point and shows
the evidence behind its practical claims.

The corpus is deliberately small. At the time of writing it contains **11
published dossiers**, not 150. Every published record is `SOURCED` by desk
review, which is weaker than an independent field audit and is labelled that way
in the UI.

---

## 1. Runtime surfaces

| Surface | Entry point | Rendering | Purpose |
|---|---|---|---|
| Landing | `app/page.tsx` → `components/landing/LandingPage.tsx` | Server-rendered, `force-dynamic` | Live ledger, featured dossiers, access board, honesty statement |
| Atlas | `app/map/page.tsx` → `components/map/MapHomeClient.tsx` | Client map + server data | Explore published dossiers, click unverified pins to probe them |
| Search | `app/search/page.tsx` + `app/api/search/route.ts` | Client UI, server API | Intent parsing, drive-time filtering, region guard |
| Dossier | `app/place/[slug]/page.tsx` | Server-rendered | Full access record, sources, claims, map, hidden-spot leads |
| Method | `app/method/page.tsx` | Static | Publication rules, confidence vocabulary, known limits |
| Trip pack | `app/trip-pack/page.tsx` → `components/trip/TripPackClient.tsx` | Client | Cached dossiers and precomputed drive times for a corridor |
| Probe API | `app/api/probe/route.ts` | Server API | Evidence collection for a point the catalogue has not published |

The landing page reads live counts from `db/queries/overview.ts` on every
request. It does not use a hard-coded place count.

---

## 2. Content and database pipeline

```
content/places/*.ts  (typed dossiers, Zod-validated)
        │
        ├── scripts/seed.ts  → Postgres tables (place, town, source, claim, route, image)
        │
        └── scripts/check-content.ts  → editorial checks (lengths, sources, dates)

Postgres → db/queries/* → server components / API routes
```

- Dossiers live in `content/places/` as typed modules. They are the editable
  source of truth, not rows typed directly into a CMS.
- `db/schema.ts` holds the Drizzle schema. `scripts/seed.ts` is idempotent.
- The public read model is the `public_place` view/table plus its source,
  claim, route and image rows.
- `db/queries/overview.ts` computes the landing ledger, featured rows and
  corridor counts in SQL. Corridor counting is done in JavaScript through
  `countCorridorPlaces` / `countCorridorPoints` to avoid an invalid Postgres
  array binding.
- `scripts/check-publishable.ts` and `scripts/check-towns.ts` guard the
  publication contract; `check:content` covers dates, source presence and text
  length.

There is no AI-generated place prose in the published corpus. Tamil and English
copy are authored separately.

---

## 3. Search and the region guard

`lib/search/intent.ts` parses a query into a facet, a town hint, a known place
hint and free text. `lib/search/synonyms.ts` supplies bilingual vocabulary.

Rules enforced in `app/api/search/route.ts`:

1. **A generic category is not a destination.** “Waterfalls near Coimbatore”
   searches the `WATER` facet; it never geocodes “waterfalls” as a place.
2. **Drive-time filtering only applies to an explicitly chosen town.** When a
   query contains a named town, results outside the reach are hidden. When the
   town is merely inferred, distant results are shown with their drive time
   instead of being silently dropped.
3. **The region guard is hard.** A specific destination that resolves outside
   the Coimbatore + 60 km perimeter returns `OUT_OF_REGION`; external results
   are filtered with `inRegion` before they can appear.
4. **Commercial and civic queries are rejected** by `isTourismQuery` before
   any geocoding spend.

`lib/geo.ts` owns the perimeter polygon, bbox handling and distance helpers.
Tests in `lib/geo.test.ts`, `lib/search/intent.test.ts` and
`db/queries/taxonomy.test.ts` cover the guard and the intent parser.

---

## 4. Official-source evidence pipeline

The runtime registry is `lib/probe/registry.ts`. Each source declares:

- a stable `id`, publisher, authority and canonical URL;
- `retrievedAt`, the date a human last reviewed the page;
- `expectedMarkers`, broad phrases that prove the fetched page is still the
  page we think it is;
- optional coordinates and facets for proximity matching.

Two scripts keep this honest:

| Command | Network | Writes | Purpose |
|---|---|---|---|
| `npm run sources:ingest` | Yes | `content/sources/official-evidence.json` | Fetch every source, validate HTTP/HTML/markers, record SHA-256 hashes, size, final URL and a readable excerpt |
| `npm run check:sources` | No | Nothing | Validate the committed snapshot against the registry, require `ok`, HTTP 200, all markers, and fail if the snapshot is older than 180 days |

The committed snapshot is what CI checks. A district website being down does
not break CI, but a stale or mismatched snapshot does. Refresh the snapshot
before the 180-day window closes and commit the diff for review.

The registry currently covers district tourism pages, the Anamalai Tiger
Reserve, Tamil Nadu Tourism and the Tamil Nadu Forest Department. It is a
**source-identity check**, not proof that every sentence on the page is current
or that access rules have not changed.

---

## 5. Unverified-pin probe

`lib/probe/probe.ts` orchestrates evidence collection for a coordinate the
catalogue has never published. Adapters live under `lib/probe/adapters/`:

- OpenStreetMap API 0.6 (with an Overpass fallback when available);
- Wikipedia geosearch in English and Tamil, capped at 10 km;
- official government pages in the registry;
- nearest catalogue dossier and nearest base town.

The response is explicit about confidence:

- `CORROBORATED` means more than one independent source agrees on the place
  identity or location. It does **not** mean access is verified.
- `UNVERIFIED` means the point is a lead only.

Every probe response includes the evidence list, source health, retrieval
timestamps and warnings. `components/map/SpotProbePanel.tsx` labels the result
as unverified and links back to the sources. The probe never fabricates a gate
time or a permit rule; `accessHint` is null unless a fetched source supplied it.

The API is rate-limited and cached for 15 minutes
(`app/api/probe/route.ts`).

---

## 6. Offline scope

The build has a hand-written service worker (`public/sw.js`) and a client
download path (`lib/offline-cache.ts`).

What is cached:

- dossier text and precomputed drive times in `localStorage`
  (`lib/offline-pack.ts`);
- the HTML shell and Next.js chunks for `/trip-pack`, `/saved`, `/method`,
  `/offline` and every dossier in the downloaded corridor;
- map tiles as the reader pans the map online, capped at 500 tiles.

What the pack guarantees:

- a downloaded dossier, its Tamil copy, source table and drive times reopen
  after a cold start with the network disabled;
- the offline banner and `/offline` fallback explain what is missing;
- clearing a pack evicts its dossier pages from the service-worker cache.

What it does not do:

- it does not bulk-download map tiles, so unviewed map areas are blank offline;
- the basemap can read a PMTiles extract when `NEXT_PUBLIC_PMTILES_URL` is set,
  but no extract is committed and offline tiles are still view-cached;
- search, live Telegram alerts, corrections and an unpacked route need a
  connection.

Packs are built by `scripts/build-pack.ts --local` and committed under
`public/packs/<corridor>/`. `npm run check:plan` verifies all three manifests
exist, contain no site-location key, reference files under their own corridor,
and match the committed dossier byte sizes and SHA-256 hashes.

---

## 7. Testing and CI

- `npm test` runs Vitest unit tests (pure functions only; no database needed).
- `npm run lint` runs ESLint with generated/build directories ignored.
- `npx tsc --noEmit` typechecks the app and scripts.
- `npm run check:content`, `check:banned` and `check:sources` enforce
  editorial and evidence rules.
- `npm run check:plan` enforces screen, API, plan, privacy, offline-shell and
  pack-manifest coverage against the planning documents.
- `npm run build` must pass before deploy.
- `.github/workflows/ci.yml` runs all of the above on pushes and pull requests.
- Playwright specs live in `playwright-test/` and target a running local
  server. They are manual/best-effort because they depend on a seeded database
  and, for social-panel tests, external services.

The unit tests cover:

- perimeter and bbox behaviour (`lib/geo.test.ts`);
- corridor counting without a database (`db/queries/taxonomy.test.ts`);
- HTML extraction and evidence excerpts (`lib/probe/html.test.ts`);
- registry integrity and proximity matching (`lib/probe/registry.test.ts`);
- intent parsing and tourism-query rejection (`lib/search/intent.test.ts`);
- PMTiles/Protomaps style generation and raster fallback (`lib/map/basemap.test.ts`);
- access-reality, arrival-watch and share-card copy (`lib/places/*.test.ts`,
  `lib/share/card.test.ts`).

---

## 8. Known constraints

- **Corpus size:** 32 dossiers. The UI reads the live count. Do not present the
  seed data as a 150-place catalogue.
- **Verification depth:** desk review of published sources, not field visits.
- **External dependencies:** Overpass mirrors are unreliable; Wikipedia
  geosearch is capped at 10 km; official sites can change without notice.
- **No background geofencing in the browser.** Telegram is the only background
  location channel.
- **Offline map is view-cached.** Dossiers and drive times reopen cold; map
  tiles are not bulk-downloaded and no PMTiles corridor extract is committed.
- **Deployment:** the old Vercel URL in early notes is no longer this project.
  Treat local or freshly deployed environments as authoritative.
