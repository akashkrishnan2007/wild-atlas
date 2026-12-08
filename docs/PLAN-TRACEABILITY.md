# Wild Atlas — Plan Traceability

**Snapshot:** 8 December 2026
**Purpose:** show which requirements in the planning documents are actually live,
which are deliberate deviations, and which are still open. This is an audit, not
a claim that every line of every plan file is finished.

## 1. Authority order

`docs/README.md` resolves the competing documents. This build follows that order:

| Domain | Authority | How this repo applies it |
|---|---|---|
| Product scope, taxonomy, monetisation | `master.md` | Dossiers are free; the Trip Pack is the paid utility; no sponsored placement; no national coverage. |
| Screens, API shapes, module boundaries | `docs/01-SCREENS.md`, `docs/03-API-CONTRACTS.md`, `docs/04-KIRO-MODULES.md` | Routes and response shapes follow the pack, with the home-screen deviation below. |
| Engineering sequence, gates, testing | `IMPLEMENTATION-PLAN.md` | Stages 0–7 are represented; Stage 8 signals remain deferred. |
| Reverse-engineered inventory | `REVERSE-ENGINEERING-SPEC.md` | Used as a cross-check, not as a second source of truth. |

### Deliberate deviation: the home screen

The screen pack makes `/` the map home (S1). This build makes `/` a
server-rendered editorial landing page with live ledger counts, and keeps the
full atlas explorer at `/map`. The reason is conversion and first paint: a
cold visitor sees what the product is, how many dossiers exist and what is
sourced before the map bundle loads. Search remains at `/search`; the map is one
click away and is still the primary exploration surface. This is a product
decision, not an accidental omission.

## 2. Screen coverage (S1–S19)

| Screen | Route / trigger | Status | Evidence |
|---|---|---|---|
| S1 Map home | `/` and `/map` | **Implemented, with deviation** | Landing at `app/page.tsx`; explorer at `app/map/page.tsx`. |
| S2 Search entry | `/search` | **Implemented** | Search page and `/api/search/suggest`. |
| S3 Search results | `/search?q=…` | **Implemented** | Relevance, drive times and region guard in `app/api/search/route.ts`. |
| S4 Filter sheet | sheet on search/map | **Implemented** | `components/filters/FilterModal.tsx`, `/api/towns`, `/api/reach`. |
| S5 Preview card | half sheet on map/search | **Implemented** | `components/place/PreviewCard.tsx`, including hidden-gem video preview. |
| S6 Dossier | `/place/[slug]` | **Implemented** | Source table, claims, access point, drive times, corrections. |
| S7 No results / out of region | state of search | **Implemented** | `OUT_OF_REGION` and nearest-result fallback. |
| S8 Correction | sheet on dossier | **Implemented** | `CorrectionModal` → `POST /api/corrections`. |
| S9 Location explainer | `/location-permission` | **Implemented** | Explainer plus one-shot browser location. |
| S10 Telegram link | `/settings/telegram` | **Implemented** | Link code, deep link and status polling. |
| S11 Link confirmation | bot `/start <token>` | **Implemented** | Webhook and link-token exchange. |
| S12 Live-location instruction | bot `/nearby` | **Implemented** | Instruction copy; the bot never claims it can start live location itself. |
| S13 Arrival digest | live-location update | **Implemented** | Digest + notification budget + dedupe. |
| S14 Feedback | bot callback | **Implemented** | Feedback callbacks write the audit trail. |
| S15 Alert settings | `/settings/alerts` | **Implemented** | Radius, quiet hours, pause, unlink, preferences API. |
| S16 Saved places | `/saved` | **Implemented** | Device-local saves; pack membership flag. |
| S17 Trip declaration + pack | `/trip-pack`, `/trip/[corridor]` | **Implemented** | Local manifests for all three corridors, dossier download, dates, delete. |
| S18 Offline state | `/offline`, pack pages | **Implemented (partial map)** | Service worker + cold-start dossier cache; PMTiles basemap when configured, but map tiles cache only as viewed. |
| S19 Method | `/method` | **Implemented** | Publication rules, source grades, 180-day rule, privacy. |

### Added commercial surfaces

| Surface | Route | Why |
|---|---|---|
| Plans & licensing | `/plans` | States the ₹399/year Trip Pack and access-data licence without pretending a checkout exists. |
| Privacy policy | `/privacy` | Definition-of-done requirement; describes what the build actually stores. |
| Gate 0 token sheet | `/_design/tokens` (rewrites to `/design/tokens`) | Gate 0 approval artefact. |
| Offline fallback | `/offline` | S18 fallback for a route that was never packed. |

## 3. API contracts

All 23 endpoints in `docs/03-API-CONTRACTS.md` have a route file. The check is
automated by `npm run check:plan`.

Public read: `/api/health`, `/api/taxonomy`, `/api/towns`, `/api/places`,
`/api/places/{slug}`, `/api/search`, `/api/search/suggest`, `/api/nearby`,
`/api/reach`.

Device writes: `/api/corrections`, `/api/telegram/link`,
`/api/telegram/link/status`, `/api/telegram/unlink`, `/api/preferences`.

Trips and packs: `/api/trips`, `/api/trips/{tripId}`,
`/api/trip/{corridor}/pack`, `/api/trips/{tripId}` (DELETE).

Internal: `/api/telegram/webhook`, `/api/cron/telegram`, `/api/cron/purge`,
`/api/revalidate`.

Additional probe endpoint: `/api/probe`. It is outside the original contract
and is always labelled **unverified**.

## 4. Revenue model

| Plan requirement | Status | Evidence |
|---|---|---|
| Dossier reading is never paywalled | **Implemented** | No auth gate on `/place/[slug]`; `/plans` states the rule. |
| Trip Pack is the paid utility | **Implemented as a beta product; no payment** | Real local pack manifests, offline cache, ₹399 planned price on `/plans` and `/trip-pack`. Payments are a documented non-goal for Phase 1. |
| Never sell placement | **Implemented as policy** | `/method`, `/plans` and landing copy; no sponsored data path. |
| White-label / access-data licensing | **Partly implemented** | Landing strip, `/plans` licensing section and mailto. No CRM, contract flow or tenant isolation. |
| Honest corpus size | **Implemented** | 32 dossiers, 19 routed towns, 22 registry rows. The UI says “not 150; these exact ones” and reads the counts live. |
| Re-verification economics | **Implemented** | 180-day rule, source grades, official-source validator, verification events. |

The price is a plan target, not revenue already collected. The beta takes no
payments.

## 5. Build-plan gates

| Gate | Requirement | Status |
|---|---|---|
| Gate 0 | Tokens, type, language default, `/_design/tokens`, `check:publishable` | **Token sheet and publishable check implemented**; no formal approval screenshot archive. |
| Gate 1 | Siruvani dossier with Tamil/English, access, sources | **Implemented** |
| Gate 2 | Map with real pins, bottom sheet, base-town control | **Implemented** |
| Gate 3 | Full dossier renderer and correction sheet | **Implemented** |
| Gate 4 | Search intent, Tamil, zero-result fallback | **Implemented** |
| Gate 5 | 22-town registry, matrix, drive times, reach hull | **Implemented with data caveat**: 22 town rows, 19 eligible/routed; 3 are ineligible. |
| Gate 6 | Telegram link, digest, live location, feedback | **Implemented; not re-tested on a physical phone in this pass.** |
| Gate 7 | Trip Pack, service worker, offline dossiers | **Implemented for dossiers and drive times; PMTiles bulk offline is not built.** |
| Gate 8 | Signals | **Deferred by design** until enough `signal_daily` history exists. |

## 6. Definition-of-done audit

| Item | Status |
|---|---|
| 12 publishable dossiers | **32** — the corpus is intentionally published only where sources and Tamil review exist. |
| Each dossier Tamil-reviewed | Content carries the review fields; a fresh native review is still recommended before a paid launch. |
| `check:publishable` passes | **Passes: 32/32.** |
| Public DTOs contain no site coordinates | **Passes** for packs; dossiers expose the access point, not restricted site coordinates. |
| Telegram flows work on a real phone | **Not verified in this pass.** |
| Trip Pack works in airplane mode | **Dossiers work after cold start; map tiles only for viewed areas.** |
| Lighthouse accessibility ≥95 | **Not measured in this pass.** |
| Error tracking, uptime, spend alerts | **Not configured** in the repo. |
| Privacy policy and method page | **Both live.** |
| Backup restore tested | **Not tested in this pass.** |
| Kill switch tested | **Not tested in this pass.** |

## 7. Deliberate non-goals preserved

These remain out of scope, matching `master.md` §14 and `IMPLEMENTATION-PLAN.md`:

- booking and payments;
- user accounts and passwords;
- social feed or profiles;
- itinerary optimiser;
- national/global coverage;
- browser background geofencing;
- AI-written descriptions;
- sponsored placement;
- `/trending` or `/discover` at launch;
- recommendation ML.

## 8. How to verify this audit

```bash
npm run check:plan        # screens, APIs, plans, privacy, offline shell, pack manifests
npm run check:publishable # all published dossiers
npm test                  # unit tests
npm run check:content     # bilingual content contract
npm run check:sources     # 10/10 official pages, offline evidence snapshot
npm run check:banned      # vocabulary guard
npm run build             # production build
```

Run the app with an explicit database URL if your shell exports a stale one:

```powershell
$env:DATABASE_URL='postgres://postgres:wildatlas@127.0.0.1:5432/wildatlas'
npm start
```

Then check `/`, `/plans`, `/privacy`, `/trip-pack`, `/_design/tokens`, `/map`,
`/offline`, and one dossier. For the offline check: download a pack in a
production build, reload the dossier with the network disabled, and confirm the
dossier text, Tamil copy, sources and drive times render.

## 9. Remaining work that would make this a paid launch

1. Native Tamil sign-off on the 32 dossiers and the marketing surfaces.
2. A real phone test of Telegram link, digest, live location, feedback and stop.
3. A committed PMTiles corridor extract plus a bulk-tile download path to close
   the map half of S18. The basemap already reads `NEXT_PUBLIC_PMTILES_URL`; the
   remaining gap is the extract and offline bulk caching.
4. Payment, invoicing and entitlement work if the ₹399 price is activated.
5. Error tracking, uptime checks, spend alerts, backup restore and kill-switch
   drills.
6. Lighthouse and low-end Android performance measurements.
7. Expand to 12+ dossiers without lowering the source bar.
