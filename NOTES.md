# Working Notes — Squanchy Bakery Fridge Monitor

## Time Spent

- Planning, docs & CI setup: ~[fill in] hrs
- Backend (parser, normalizer, SQLite, anomaly engine, tests): ~[fill in] hrs
- Frontend (UI primitives, mobile-first dashboard, chart, upload, export): ~[fill in] hrs
- Sample data, review & polish: ~[fill in] hrs
- **Total:** ~[fill in] hrs

## Tech Stack & UI Architecture Rationale

- **Node.js + TypeScript + Express:** Matches core stack requirements, keeps ingestion/anomaly logic cleanly decoupled from UI, and runs locally with zero external setup.
- **React + Vite + Tailwind CSS + Recharts:** Fast local dev/build, rapid mobile-first responsive layouts, and clear threshold/trend charts.
- **Tailwind + Reusable UI Primitives (`Card`, `SectionHeading`, `StatusBadge`, `MetricTile`, `DataRow`, `FilterBar`):** Avoids bloated third-party component kits while keeping spacing, typography (`tabular-nums`), status colors, and mobile-to-desktop layouts consistent across views.
- **SQLite (`better-sqlite3` 13):** Embedded single-file DB requiring no Docker, external server, or accounts on a reviewer's laptop. v13 ships macOS, Windows, and Linux binaries inside the package (chosen at runtime), so `npm install` does not compile. It requires Node.js 22+.
- **SheetJS (`xlsx`) + Zod:** Parses `.csv`/`.xlsx`/`.xls` with shifting headers in one library. Zod validates mapped rows. No PapaParse — SheetJS reads CSV and Excel on the same path.
- **Vitest + ESLint + Prettier + GitHub Actions:** Enforces small, clean PR diffs with automated checks.
- Didn't use pnpm, bun etc to not force reviewers to have it on their machines

## Scope: In vs. Out

### In Scope

- **Per-location weekly upload** of emailed logger dumps (`.csv` / `.xlsx` / `.xls`). Location first, then a file slot **per fridge** with a logger picker from that bakery’s ids. Raw files are time + temperature only — identity comes from the form, never from the filename or last SQLite row. The UI (filters, fridge cards) is the spreadsheet replacement going forward.
- Normalization: Fahrenheit -> Celsius, `ERR` readings, date normalization, chronological sorting, name normalization, per-reading branch/fridge (so a moved logger does not merge histories), and idempotent deduplication.
- Anomaly detection with a **configurable threshold** (default `5.0°C`, e.g., `7.0°C`) separating sustained breaches/warming, single-reading door-open spikes, and reporting gaps.
- Reusable UI primitive set (`PageShell`, `Card`, `SectionHeading`, `StatusBadge`, `MetricTile`, `DataRow`, `FilterBar`) powering a mobile-first dashboard grouped by fridge (incident-tinted cards, additive branch + incident-kind filters), a fridge detail **page** (chart + timeline), weekly upload, and print CSS. No dedicated `/incidents` route in this pass.
- ~3-month synthetic seed (dense last week + hourly history), messy sample files, focused unit tests, and GitHub Actions CI.
- **Inspector & cleaned data export:** Downloadable CSV exports (both cleaned normalized readings and Ministry of Health breach/incident summaries) plus a clean print/PDF layout (`@media print`).

### Out of Scope

- **Real-time alert-capable IoT loggers / live hardware webhooks:** While modern IoT temperature sensors support continuous telemetry and instant push alerts, building hardware integrations or live ingestion now would over-engineer the MVP before Summer validates her workflow (and requires external services/hardware rollout). Worth pitching to Summer as a Phase 2 upgrade—it solves the weekly manual export bottleneck completely and creates a strong follow-on engagement / billable scope for the agency.
- **Heavy UI component libraries (MUI, AntD):** Adds bundle weight and override friction; custom Tailwind primitives give cleaner studio polish faster.
- **Auth / user roles:** Single local user; login adds setup friction with no value here.
- **Email/WhatsApp ingestion:** Requires external accounts/services and violates offline local execution.
- **Runtime LLM/Ollama inference:** Thresholds, durations, and unit conversions must be deterministic without requiring local model downloads.
- **Heavy list virtualization:** Fridge **cards** paginate on `GET /api/fridges` (`page`/`limit`/`total`). Historical **readings** are a date window (`from`/`to`), not `OFFSET` pages — a chart needs a contiguous series.
- **Dedicated incidents page / toast library / optimistic ingest:** Incidents are visible on dashboard cards (tint + kind filter). Errors are inline `Banner`s. Upload/reset wait for the server.
- **100% test coverage:** Targeted unit tests cover domain edge cases instead of boilerplate UI tests.
- **Persisted incidents table:** Not in the initial ask. Readings are the source of truth; `classifyAnomalies` runs at query time with the inspector’s `threshold`. If we later store incidents, we can backfill from historical `readings` — nothing is lost.
- **Historical combined-spreadsheet upload form:** Nice-to-have. Summer’s handmade ~3k-row Excel (logger/branch/fridge/time/temp already in columns) is **not** a product screen yet. `npm run seed` still loads that kind of file through `ingestHistorical` so demos have data. A later form can call the same helper; weekly ingest stays raw-only so a combined sheet cannot be stamped as one city.

## Gotchas & Data Used for Inference

- **Fahrenheit readings (`TL-0231`, Haifa):**
  - _Data:_ last week `01/12/2026 06:00 | 38.3` and `06:15 | 39.0`; history copy on `2026-09-14`.
  - _Inference:_ Normal fridge Celsius readings are `3.5`–`9.4°C`; `38.3` and `39.0` correspond to `~3.5°C` and `~3.9°C` in Fahrenheit. Convert `(F - 32) * 5 / 9` with manual override support.
- **Sensor error readings (`TL-0231`, Haifa):**
  - _Data:_ last week `01/12/2026 06:30 | ERR` (also `2026-09-14 07:00` in history).
  - _Inference:_ Failed sensor reading—must not crash ingestion or parse as `0°C`. Record as an error reading.
- **Mixed dates & out-of-order rows (`TL-0231`, `TL-0417`, `TL-0388`):**
  - _Data:_ last-week ISO vs. `01/12/2026 06:00` (`DD/MM/YYYY`) on Haifa; fixtures still cover out-of-order `TL-0417` stamps.
  - _Inference:_ Normalize both formats to canonical timestamps and sort chronologically per series before gap/duration checks.
- **Name casing & logger relocation (`TL-0417`, Tel Aviv):**
  - _Data:_ Walk-in most days; `2026-10-01`–`2026-10-03` as `tel aviv` / `Display 2`. Widen From/To into October to see the split histories.
  - _Inference:_ Normalize branch/fridge casing (`tel aviv` -> `Tel Aviv`). Each stored reading keeps its own branch and fridge, so moving `TL-0417` keeps `Walk-in` and `Display 2` histories separate. There is no assignment timeline.
- **Duplicate rows (`TL-0512`, Jerusalem):**
  - _Data:_ `TL-0512 | Jerusalem Dairy | 2026-12-03 06:15` appears twice (history copy on `2026-09-14`).
  - _Inference:_ Deduplicate via unique `(logger_id, recorded_at)` so re-uploads never double-count readings or durations. The first stored row wins; a later file does not overwrite temperature or fridge.
- **Time gaps (`TL-0512`, Jerusalem):**
  - _Data:_ last week `2026-12-03 06:15` -> `08:30` (history copy `2026-09-14 07:00`–`08:00` skipped).
  - _Inference:_ Standard interval is 15 min; a 2h 15m jump indicates missing logger data and should be flagged as a gap.
- **Several incident kinds on one fridge:** Classification records every episode (ERR, gap, spike, sustained). The card tint / `StatusBadge` is the **worst** rank (sustained → gap/ERR → spike). Non-zero counts still show as extra pills. Default week: `TL-0417` spike+ERR, `TL-0233` ERR+sustained, `TL-1301` ERR+spike+gap. Healthy cards (e.g. Tel Aviv Display 2, Jerusalem Pastry) stay `ok` in 1–7 Dec.
- **Single spike vs. sustained warming (`TL-0417` vs. `TL-0388`):**
  - _Data:_ last week `TL-0417` `4.1 -> 9.4 -> 4.3`; `TL-0388` on `2026-12-02` `4.6 -> 5.4 -> 6.3 -> 7.1`.
  - _Inference:_ Single-reading spike that recovers = benign door opening; consecutive rises / sustained readings above threshold = warming incident.

## Decisions Made Without Asking Summer

- **Persistent historical storage with date filtering (rather than session-only state):** Saves prior weekly logs in SQLite with idempotent deduplication so Summer can filter by date/week, check multi-week spans for inspectors, and preserve logger relocation history—while providing a simple demo reset option if needed.
- **Fahrenheit inference cutoff `>= 32`:** Logger files rarely label units. Values at or above freezing-in-°F (`38.3`, `39.0`) convert with `(F - 32) * 5 / 9`; door-open spikes like `9.4` stay Celsius. An explicit `unit` override skips the heuristic.
- **Keep / reject / never silent on ingest rows:** A sensor `ERR` (or blank/non-numeric temp) is a **kept** reading with `isError: true` — it is not `0°C` and not a thrown failure. A missing logger, branch, fridge, or parseable timestamp **cannot be placed** on a fridge timeline, so that row is **rejected with a reason** and the rest of the file still normalizes. We do **not** fail the whole upload on one bad line, and we do **not** silently store empty identity as fridge key `::`. Ingest should surface `rejected` to Summer as skipped rows.
- **Configurable threshold (default `5.0°C`):** Answers `> 5°C` out of the box while supporting ad-hoc checks (e.g., `> 7°C`).
- **SQLite + local Node 22+/React:** Zero accounts, zero API keys, instant local startup. `better-sqlite3` 13 will not install its prebuilt binary on Node 20.
- **No logger-assignment table and no upload guesses:** `valid_from` / `valid_to` would only copy the branch and fridge already stored on each reading. Histories stay separate because those columns are on the reading. The branch list is short, so a raw file does not guess from the filename or from the latest row. Summer picks a branch, which narrows loggers and fridges.
- **Loggers never move between bakeries:** A unit can change fridges inside the same city (Walk-in → Display 2), so the weekly form lists **all loggers at that bakery** on every fridge slot. We do **not** list other cities’ logger ids. `GET /api/catalog` is bakeries on page load; `GET /api/catalog/branches/:name` is that city’s fridge names + logger ids after she picks a bakery. Weekly ingest accepts any `(fridge, logger)` pair that both belong to the chosen city — not only the catalog’s current seat.
- **No ORM and no database login:** `better-sqlite3` talks to a file path (`server/data/app.db`, or `SQLITE_PATH`). There is no username, password, or connection string. `migrate()` runs on open and currently creates `readings` if it is missing. That will not alter an existing table. The next schema change is a numbered step in `migrate.ts`, recorded in `schema_migrations`. Deleting the gitignored db file also starts clean.
- **First write wins on `(logger_id, recorded_at)`:** Re-upload ignores the duplicate. Temperature, fridge, and source file from the first insert stay. A corrected re-upload does not overwrite them.
- **Sustained breach vs. spike vs. gap classification:** Prevents delivery spikes from hiding slow failures or dead loggers.
- **Idempotent ingestion + CSV/print export:** Safe re-uploads and fast inspector reporting.
- **Bulk ingest replaces the Sunday Excel paste:** Branch managers still email logger dumps. Summer uploads **all of them in one request** (`files[]`). Combined sheets persist as-is. Only raw files need the branch → logger → fridge picker, keyed by filename. A mixed batch that is missing identity for any raw file is rejected with no writes, so she never gets a half-loaded week. Filters and export live in the app (PR 6 / client), not in a sheet she maintains.
- **All-or-nothing on a failed _file_, not a failed _row_:** A bad line inside a file is still skipped and siblings persist (keep / reject / never silent). A raw file with no picker values, or any file that cannot be parsed, fails the **whole batch** and writes nothing. Incomplete identity is a required-field submit — persisting 11 branches would look like a complete week and lie in gap/health views. An unreadable file is the weaker case (junk PDF in the email pile); we still fail the batch for now because (1) preview is the parse gate, (2) first-write-wins makes “fix one file, re-POST the same pile” safe, (3) a phone UI does not yet have per-file retry. Revisit parse failures when the upload screen can list which attachment failed; do not relax the assignment rule.
- **Historical spreadsheet backfill is deferred:** `ingestHistorical` remains for seed/demo. A UI form that posts a combined sheet is a later nice-to-have, not mixed into the weekly location form.
- **Picker only when metadata is missing:** Raw logger files (time + temp) use the ordered branch → logger/fridge list before rows are stored. A combined sheet that already has those columns skips that step.
- **Ingest stays on the request thread (no worker threads / child processes):** This is deliberate, not a missing backend pattern. A weekly dump is still small; seed history is larger but CLI-only. SheetJS + normalize + one SQLite connection is fine on a laptop. `better-sqlite3` is synchronous and already used from a single connection; workers would copy buffers, open a second handle (or RPC), and complicate errors without changing wait time on a phone. Offload only if a later dump is large enough to block `GET /api/health`.
- **CSV and XLSX via SheetJS:** The prompt never named a file type. Branch dumps are typically CSV; Summer’s weekly paste is Excel. We accept `.csv`, `.xlsx`, and `.xls` through one reader (`xlsx`) instead of adding PapaParse or inventing a custom format. JSON/PDF and headerless “first two columns” files are out of scope.
- **Logger cadence 15 minutes; duration is sample endpoints:** Until Summer confirms cadence, a **gap** is any adjacent pair farther than 15 minutes (`06:15` → `08:30`), except the overnight pause from the last evening sample (~21:45) to the next 06:00. A 30-minute jump is one missed beat — that is a reporting gap, not the definition of a temperature incident. **Sustained** is about consecutive samples above threshold (or a high with no confirmed recovery), not “warm for ≥30 minutes.” Incident `durationMs` is last timestamp minus first in the episode (a one-sample spike or `ERR` is `0`). Exact `threshold` is not a breach (`tempC > threshold`).
- **Incidents are derived, not stored:** Classification was left out of SQLite because the MVP ask is inspectable readings plus on-demand “what exceeded 5°C / 7°C?”. Changing threshold must not require re-ingest. A later `incidents` table can be backfilled from `readings`.
- **One bakery per city; several fridges and loggers per location:** `branch` is the city (Haifa, Tel Aviv, …). A location is not a single fridge. Catalog shape is location → fridges → `loggerIds[]` (multiple loggers on one fridge are allowed).
- **One ingest UI: per-location, multi-fridge, raw logger files:** Not two forms. Location first (12 optional passes), then **one file slot per fridge** plus a logger picker (bakery-scoped, so a moved cabinet still has an id). Combined historical upload is deferred (see Out of Scope). A combined sheet must not be posted as a weekly Haifa file (that would stamp every row as Haifa).
- **Per-location weekly submit:** One `POST` per city so a bad Tel Aviv file does not roll back Haifa. Empty locations are not posted. All-or-nothing still applies **inside** that request.
- **Branch catalog is a committed backend config, not SQLite:** Reference data (which logger sits in which fridge this week) does not belong next to readings. `POST /api/demo/reset` wipes temperatures, not the floor plan. There is no in-app editor, so Git is how the list changes. `GET /api/catalog` lists bakeries; `GET /api/catalog/branches/:name` lists that city’s fridges and loggers. Weekly ingest checks fridge ∈ city and logger ∈ city (not the current fridge seat). Do not infer fridge from logger id. Seeded combined rows may still show an older fridge for a moved logger.
- **HTTP inputs are trimmed, length-capped, and schema-checked:** Multipart `branch` / assignments, query `threshold` / dates / enums, and `fridgeKey` are Zod-validated. Filenames are reduced to `basename` so a path in `originalname` cannot be used as an assignment key. Unknown fridge at that bakery, or a logger from another city, is 422, not stored.
- **Fridge detail is a full page (`/fridges/:fridgeKey`), not a modal or sheet:** Native back, room for the chart, shareable URL with `threshold` / week chips. A bottom sheet would clip the series and fight the phone back button.
- **Fridge-list paging is on the API; readings are not:** `GET /api/fridges` will return `{ fridges, total, page, limit }`. Classification still walks every fridge then slices (payload/UI win, not query-cost). Cursor pagination is skipped — sort is stable (status → branch → fridge). Readings stay `from`/`to` week chips.
- **Incidents on the dashboard, additive filters:** No `/incidents` screen. Cards use `StatusBadge` token tints. Filter pills: All, Sustained, Gaps, Sensor ERR, Door-open, Healthy. Kind is “has this incident” (`incidentType=gap` keeps a fridge that also spiked). `branch` AND `incidentType` (Healthy uses `status=ok`). `warning` status is not the incident filter — it lumps gap and `ERR`.
- **Dashboard dates + 0–10°C “too warm above”:** Default From/To is the last week of seed (`2026-12-01`–`2026-12-07`). `GET /api/fridges` classifies only that window, so Healthy means clean in-range (not “never in history”). All keeps `status=ok` cards even when peak is at or below the cutoff. Healthy ignores the peak cutoff (Pastry still matches at 9°C). Kind pills still require `peakTempC > threshold`. Selector is 0–10°C integers; swap for a free input if Summer needs >10°C. Cards show kind counts (and a Healthy pill when ok) — no duplicate worst-status chip.
- **Client state split:** TanStack Query for catalog / fridge list / detail / mutations (no persist). Dashboard filters + page in the URL. Upload wizard is component `useState` (no form Context, no react-hook-form). No optimistic list after ingest — all-or-nothing write would lie. Inline Banner, not toasts.
- **Tailwind 4 `@theme` in `client/src/index.css`:** Warm cream/stone surfaces plus semantic `--color-critical|warning|info|ok`. Card tints reuse those tokens only. `pb-safe` / `viewport-fit=cover` for a phone home indicator. Print CSS hides chrome.

## Backend loose ends (after query/ingest wrap-up)

Still fine to ship FE against this API; fix only if a screen blocks.

- **No historical upload HTTP.** `ingestHistorical` is seed-only. Combined-sheet UI is a later nice-to-have.
- **No export endpoints.** Inspector CSV/Excel was deferred; print CSS on the client is the short path.
- **`/api` only works through the Vite proxy** in `npm run dev`. No CORS headers; no Express `static` for `client/dist`. `vite preview` / opening the built HTML alone will miss the API.
- **Catalog fill-in:** NOTES hardware is real; remaining cities/loggers in `BRANCH_CATALOG` are take-home stand-ins.
- **Readings date filter** is in-memory in the query service. Default week is a few thousand points; widening to three months is still laptop-scale.
- **Weekly form vs seed:** dashboard demos need `npm run seed`; the UI cannot load `combined-week.csv`.
- **Time spent / truncated Summer questions** in this file still need a human pass.
- **Multer caps:** 50 files, 10MB each — show the 400 message in the upload banner.

## Questions to Ask Summer Before Going Live

- How long should historical temperature logs be retained in the system, and do you typically check specific dates/weeks when reviewing branches or handling inspections?
- What is the exact logging cadence across fridges (e.g., 15 min), and should breach duration count interval span or sample endpoints?
- If one logger attachment is unreadable, should the rest of the week still land, or should she fix that file and re-upload the whole pile (current behavior)?
- What threshold/duration defines a door-open
