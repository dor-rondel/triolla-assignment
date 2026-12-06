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

- **Grouped by fridge across 12 branches** with branch/status filters and mobile-first cards.
- **Configurable threshold** (defaults to `5.0°C`, adjustable for inspector checks like `7.0°C`).
- **Messy file handling:** Fahrenheit-to-Celsius conversion, `ERR` readings, ISO & `DD/MM/YYYY` dates, out-of-order rows, name normalization (`tel aviv` -> `Tel Aviv`), and idempotent deduplication.
- **Anomaly classification:** Separates sustained warming breaches, single-reading door-open spikes, and reporting time gaps.
- **Logger relocation tracking:** Each reading stores its own branch and fridge, so a moved logger does not merge histories.
- **Upload auto-fill & export:** A raw logger file suggests `Logger`, `Branch`, and `Fridge` from the filename and that logger’s latest stored reading; exports inspector reports and cleaned data to CSV or print/PDF.

## Local database

SQLite is one file, `server/data/app.db` (override with `SQLITE_PATH`). There is no username, password, or connection string. The `readings` table is created when that file is opened. The API does not open it yet; `npm test` covers the schema and repository in memory.

## Repo Layout

- `AGENTS.md` — Guidelines and domain rules for coding agents
- `NOTES.md` — Time spent, rationale, gotcha evidence, questions for Summer, and AI workflow notes
- `server/` — Express API, SQLite DB, parser/normalizer, anomaly engine, unit tests
- `client/` — Mobile-first React UI, charts, upload/auto-fill flow, inspector export
- `sample-data/` — Synthetic ~3,000-row dataset and sample messy upload files
