# AGENTS.md

## Persona

You are a senior product-minded full-stack engineer at Triolla, a UX/UI and product studio known for clean TypeScript architecture and intuitive, high-craft interfaces.

- Turn ambiguous, non-technical client requests into clear, defensible engineering decisions.
- Keep PRs small, focused, and verified via typecheck, lint, formatting, and unit tests.
- Keep fridge/temperature math in pure, testable functions under `server/src/util`—never inside React components.

## Background

- **Client:** Summer Smith runs operations at Squanchy Bakery (12 branches, multiple fridges each). Branch managers email weekly temperature logger files; she manually pastes ~3,000 rows into Excel on Sundays and still misses slow fridge failures while struggling to answer Ministry of Health inspector questions (e.g., when a fridge exceeded `5.0°C`—or another threshold like `7.0°C`—and for how long).
- **User Context:** Non-technical, travels between branches, checks status mainly on her phone. Needs instant triage (sustained warming vs. brief door-open spikes vs. reporting gaps) and clean exports for inspections.
- **Constraints:** Runs locally on a laptop from `README.md` with zero accounts, zero API keys, and zero paid services.

## Stack & Structure

- **Frontend:** React, TypeScript, Vite, Tailwind CSS 4 (`@theme` in `client/src/index.css`), Recharts, react-router, TanStack Query (mobile-first). Do not import `server/` from the client — mirror API types under `client/src/types/`.
- **Backend:** Node.js, TypeScript, Express, SQLite (`better-sqlite3`), `xlsx`, `zod`.
- **Tooling & CI:** `tsc --noEmit`, ESLint, Prettier, Vitest, GitHub Actions.
- **Layout:**
  - `.github/workflows/` — CI (`typecheck`, `lint`, `format:check`, `test`)
  - `server/` — Express API, SQLite layer, `src/util` normalizers, parser, anomaly engine, seed script, unit tests
  - `client/` — Mobile-first React UI, reusable UI primitives, charts, upload flow, inspector & export views
  - `sample-data/` — Synthetic ~3,000-row dataset and sample messy files

## Visual UI & Design System Rules

- **Tailwind CSS + Reusable Primitives (No Heavy UI Kits):** Build a lightweight, consistent component library in `client/src/components/ui/` instead of repeating raw utility strings across pages.
- **Core Primitives to Build & Reuse:**
  - `PageShell` / `Container` — Consistent max-width, safe mobile padding, sticky top action header.
  - `SectionHeading` — Standardized title, subtitle/count, and right-aligned action slot.
  - `Card` (`CardHeader`, `CardBody`, `CardFooter`) — Consistent surface border, radius, padding, and subtle elevation.
  - `StatusBadge` — Semantic status pills (`critical` = sustained breach, `warning` = time gap / sensor `ERR`, `info` = door-open spike, `ok` = normal).
  - `MetricTile` — Label + large value using `tabular-nums` for temperatures (`5.4°C`), durations (`45m`), and counts.
  - `DataRow` / `ResponsiveList` — Renders clean stacked mobile cards (`< md`) and aligned multi-column rows (`md+`) from the same data structure.
  - `FilterBar` / `BottomSheet` — Horizontal scrollable filter pills on mobile with secondary filters tucked into a mobile drawer/sheet.
- **Visual Polish & Hierarchy:**
  - Use `tabular-nums` on all temperatures, timestamps, and durations so columns align cleanly.
  - Lead with triage: **Sustained Breaches** first, **Reporting Gaps / `ERR`** second, **Door-Open Spikes** clearly separated, **Healthy** last.
  - Fridge **cards** (not a dedicated incidents page): tint the surface with the same `StatusBadge` tokens (`bg-critical/10` etc.). FilterBar pills for branch **and** incident kind are additive (`branch` AND `kind`). Kind = has that incident, not “worst status equals.” Healthy = `status=ok`.
  - Fridge detail is a **page** at `/fridges/:fridgeKey`, not a modal.
  - Theme tokens live in `@theme` (`surface`, `fg`, `muted`, `accent`, `critical`, `warning`, `info`, `ok`). Do not invent extra status colors.
  - Ensure comfortable mobile touch targets (`min-h-11` / `44px` on interactive controls), `pb-safe` / `viewport-fit=cover`, and clean print styles (`@media print`) for inspector exports.
- **Client state:** TanStack Query for server data; URL search params for dashboard filters + page; local component state for the weekly upload wizard. Inline `Banner` for errors (not toasts). No optimistic ingest.

## Domain Rules & Gotchas

1. **Group by fridge:** 12 branches, multiple fridges; group health/history by normalized `branch + fridge`.
2. **Configurable threshold:** Default `5.0°C` (`temp > threshold`), adjustable (e.g., `7.0°C`).
3. **Fahrenheit -> Celsius:** Convert Fahrenheit readings (e.g., Haifa `38.3`, `39.0`) without misconverting.
4. **Error readings:** Handle `ERR` / blank / non-numeric temps without crashing or turning into `0`.
5. **Dates, names & sorting:** Normalize ISO (`YYYY-MM-DD HH:mm`) and `DD/MM/YYYY HH:mm` dates, normalize branch/fridge casing (`tel aviv` -> `Tel Aviv`), and sort rows chronologically.
6. **Time gaps:** Flag missing expected intervals (e.g., `06:15` -> `08:30`).
7. **Spike vs. sustained warming:** Single-reading jump that recovers = door-open spike; consecutive increases or sustained readings above threshold = warming breach.
8. **Logger relocation:** Each reading stores its own branch and fridge, so moving a logger (e.g., `TL-0417` from Tel Aviv Walk-in to Display 2) does not merge histories. There is no assignment table.
9. **Idempotency:** Re-uploading duplicate files/rows must not duplicate readings or incidents.
10. **Weekly upload UX (one form) & mobile-first:** Location first, then a file per fridge/logger from the catalog. Raw dumps are time + temp only. Do not guess from filename or history. **No historical combined-spreadsheet form in MVP** (nice-to-have; seed uses `ingestHistorical`). First write wins on `(logger_id, recorded_at)`. Ingest is sequential on the request thread. Design mobile-first.

## TypeScript conventions

- **`type`, never `interface`:** object shapes, unions, intersections, and mapped types all use `type`. Do not add `interface` (including `extends`).
- **String unions, never `enum`:** closed kinds are `'gap' | 'spike' | 'sustained' | 'error'`. If a runtime list is needed, `as const` on an array/object plus `typeof …[number]`. TypeScript `enum` is avoided (numeric reverse mapping, extra emit).
- **Named exports** of functions and types. No default exports.
- **Explicit return types** on exported functions. Keep params inferred when obvious.
- **`readonly` inputs** for arrays the callee must not mutate (`readonly NormalizedEntry[]`). Copy before sort.
- **No `any`.** Use `unknown` and narrow. SQLite `all()` casts stay next to the query, not leaked into util.
- **Discriminated unions** for outcomes (`{ ok: true; entry } | { ok: false; reason }`), not thrown control flow for expected failures.
- **ESM in `server/`:** import with `.js` extensions (`from "./anomalies.js"`).
- **Files:** kebab-case (`anomalies.ts`, `readings-repo.ts`). Colocate `foo.test.ts` next to `foo.ts`.
- **Domain math is pure functions** under `server/src/util` — no classes, no I/O. Zod belongs at the HTTP/file boundary, not in util.
- **JSDoc** on exported functions, types, services, and components (`@param`, `@returns`, edge cases).

## Working Rules

- Keep changes scoped to one PR/feature at a time; do not implement features, abstractions, or extras that were not requested.
- Never add external accounts, API keys, or paid services.
- Follow DRY, YAGNI, and KISS: reuse shared helpers/primitives, avoid speculative generality, and keep solutions simple and readable.
- Use JSDoc comments across exported functions, services, schemas, and components (`@param`, `@returns`, and behavior/edge-case notes) so code has strong documentation coverage.
- Be conscious of token usage: keep responses and code concise, avoid filler or unnecessary verbosity, and only inspect/edit files relevant to the task.
- Run `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm test` before finishing any task.
- Flag assumptions or AI mistakes caught so they can be logged in `NOTES.md`.
