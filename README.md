# Squanchy Bakery — Fridge Temperature Monitor

Local full-stack web app for Summer Smith (Operations at Squanchy Bakery) to consolidate weekly logger files across 12 branches, separate sustained warming from brief door-open spikes and reporting gaps, answer Ministry of Health questions under a configurable temperature threshold (default `5.0°C`), and export reports on mobile or desktop.

## Prerequisites

- Node.js v22+ and npm v10+
- No accounts, API keys, Docker, or paid services required.

## Quick Start

1. Clone and install:
   git clone <your-public-repo-url>
   cd <repo-folder>
   npm install

2. Start the app (API on `http://localhost:3001`, `/api/health` returns `{ "ok": true }`):
   npm run dev

3. Open the web URL printed in the terminal (typically `http://localhost:5173`).

## Checks & CI

GitHub Actions runs these on pull requests and pushes to `main`:

- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint
- `npm run format:check` — Prettier check (`npm run format:fix` to rewrite files locally)
- `npm run test:unit` — Vitest unit tests (`npm test` is an alias)

## Key Capabilities

- **Grouped by fridge across 12 branches** with mobile-first cards. Additive filters: branch **and** incident kind (sustained / gap / `ERR` / door-open / healthy). Cards are tinted by triage status — there is no separate incidents page. List paging is `GET /api/fridges`; a fridge opens `/fridges/:fridgeKey` (chart + timeline), not a modal.
- **Configurable threshold** (defaults to `5.0°C`, adjustable for inspector checks like `7.0°C`).
- **Messy file handling:** Fahrenheit-to-Celsius conversion, `ERR` readings, ISO & `DD/MM/YYYY` dates, out-of-order rows, name normalization (`tel aviv` -> `Tel Aviv`), and idempotent deduplication.
- **Anomaly classification:** Separates sustained warming breaches, single-reading door-open spikes, and reporting time gaps.
- **Logger relocation tracking:** Each reading stores its own branch and fridge, so a moved logger does not merge histories.
- **Per-location upload:** Pick a city, then attach each fridge’s raw logger file (time + temperature). Catalog lists narrow fridges and logger ids. A combined historical spreadsheet form is out of MVP (seed still loads `sample-data/combined-week.csv` for demos).

## Sample data

`npm run seed` writes [`sample-data/combined-week.csv`](sample-data/combined-week.csv) (~Sep 8–Dec 7 2026, 15-minute samples 06:00–22:00) plus small raw dumps, then wipes and loads SQLite (first-write-wins). The dashboard defaults to **1–7 Dec 2026**, which already mixes healthy fridges with spikes, sustained warming, gaps, and `ERR`. Widen From/To for older months. Combined-file ingest is seed/demo only — the app UI is weekly per-location upload. `POST /api/demo/reset` wipes readings only; run seed again to reload.

## Local database

SQLite is one file, `server/data/app.db` (override with `SQLITE_PATH`). There is no username, password, or connection string. `npm run dev` opens that file and creates `readings` if needed. After a manual upload you can inspect the file, then delete it to start empty. Automated tests use an in-memory database.

## Repo Layout

- `AGENTS.md` — Guidelines and domain rules for coding agents
- `NOTES.md` — Time spent, rationale, gotcha evidence, questions for Summer, and AI workflow notes
- `server/` — Express API, SQLite DB, parser/normalizer, anomaly engine, unit tests
- `client/` — Mobile-first React UI, charts, upload flow, inspector export
- `sample-data/` — Synthetic ~3,000-row dataset and sample messy upload files
