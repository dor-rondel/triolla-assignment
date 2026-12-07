# Squanchy Bakery — Fridge Temperature Monitor

Local full-stack web app for Summer Smith (Operations at Squanchy Bakery) to consolidate weekly logger files across 12 branches, separate sustained warming from brief door-open spikes and reporting gaps, answer Ministry of Health questions under a configurable temperature threshold (default `5.0°C`).

## Prerequisites

- Node.js v22+ and npm v10+
- No accounts, API keys, Docker, or paid services required.
- No other app running on ports 3001 and 5173

## Quick Start

1. Clone and install:

   ```
   git clone https://github.com/dor-rondel/triolla-assignment.git
   cd triolla-assignment
   npm i
   ```

2. Seed the database data
   `npm run seed`

3. Start the app (will start both server on port 3001 and client on port 5173):
   `npm run dev`

4. Open the web URL printed in the terminal (`http://localhost:5173`).

5. There is dummy data for your convenience in `./sample-data`

## Checks & CI

GitHub Actions runs these on pull requests and pushes to `main`:

- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint
- `npm run format:check` — Prettier check (`npm run format:fix` to rewrite files locally)
- `npm run test:unit` — Vitest unit tests (`npm test` is an alias)

## Repo Layout

- `AGENTS.md` — Guidelines and domain rules for coding agents
- `NOTES.md` — Time spent, rationale, gotcha evidence, questions for Summer, and AI workflow notes
- `server/` — Express API, SQLite DB, parser/normalizer, anomaly engine, unit tests
- `client/` — Mobile-first React UI, charts, upload flow, inspector export
- `sample-data/` — Synthetic ~3,000-row dataset and sample messy upload files
