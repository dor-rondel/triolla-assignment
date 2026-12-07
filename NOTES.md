# Working Notes — Squanchy Bakery Fridge Monitor

## Time Spent

- Not entirely sure, I'd estimate 10-12 hours

## Product Decisions & Assumptions Made (Needs Confirmation from Summer)

- Loggers cannot be moved between branches

  - Given branches are in different cities this seemed easonable
  - Took advantage of this to suggest loggers by branch during report upload

- Each branch is in a different city

  - Seemed reasonable from the mock data
  - Allows for easier display of the data

- She wants persistent data

  - Didn't explicitly state she looks at data by month or year but I assume she would like the ability to answer queries by the Ministry of Health or for her own business needs on a greater than 1 week basis

- 2 consecutive heatings is considered `sustained heating` and isn't explained by an open door

  - Seemed reasonable to me

- Overnight **ERR** readings are fine and not an anomoly worth reporting

  - Assumes the bakery's goods are fresh and baked daily (eg. Display 2)

- Haifa's entries are in fahrenheit

  - Seemed to be the case

- Fridge temperature queries / filters are from 0-10 degrees celsius

  - Seemed reasonable

- Summer doesn't want to look at 2-3 branches at a time, either all of them or a single branch

  - Seemed reasonable, she'll likely be asked about either about her company or a single branch

- Default temperature filter set to 5

  - That was her example in the assignment details

- If she wants to see fridges with no incidents it cancels out temperature and incident filters

  - Otherwise there could be a contradiction

- She prefers pagination over infinite-scroll on mobile

  - Less scrolling to the top for changing filters

- She doesn't want to see the chart on the individual fridge page on mobile

  - It's barely readable in that viewport

- Loggers can't be moved between fridges in the middle of the week

  - Made the upload form simpler, otherwise she'd need to provide date and hour ranges and be given more dynamic options

- If one of the logger files fails, the entire upload fails, if one line is bad we record ERR

  - If a field is faulty we don't accept the form, if there is errored reporting then we presumable can't fix it and accept the presumably, fine for the most part, file

- Logger files are of CSV format

  - Seemed reasonable

### Out of Scope

- **Real-time alert-capable IoT loggers / live hardware webhooks:** While modern IoT temperature sensors support continuous telemetry and instant push alerts, it was out of scope for this assignment. I'd try to convince her that it'd be worth the billable work to have a real-time alerting monitoring system for all her fridges and temperatures
- **Auth / user roles:** Single local user; login adds setup friction with no value here.
- **Email/WhatsApp ingestion:** Requires external accounts/services and violates offline local execution. Hypothetically we could automate the process when she receives the e-mails from her managers.
- **Runtime LLM/Ollama inference:** Requirements don't forbid usage of an open-weight open-source models to make sense of the inconsistent CSV data, but I didn't want to use docker and force the reviewers to perform a large download Ollama and a SLM/LLM on `docker compose up`
- **100% unit test coverage and E2E tests:** Targeted unit tests cover domain edge cases instead of boilerplate UI tests.
- **Persisted incidents table:** Not in the initial ask. Readings are the source of truth; `classifyAnomalies` runs at query time with the inspector’s `threshold`. If we later store incidents, we can backfill from historical `readings` — nothing is lost. Didn't want to make it part of the upload POST processing.
- **Historical combined-spreadsheet upload form:** Summer should already have her weekly Excel sheets, in theory we can have a different form for her to backfill the data and then query it, but out of scope
- **Export Weekly Spreadsheet** - If she still wanted spreadsheets like the ones she manually made, we could automate that, but seemed unnecessary here

## AI Usage

- I worked with cursor, mainly using Grok models and working in Plan, Agent, and Ask modes.
  - I worked with the agent to make an initial plan of what we're building and align on scope, standards, and expectations
  - We then broke down the problem into digestible chunks and agreed on an order to tackle them in
  - We'd then work through them individually in Plan mode then Agent mode
  - Generally, a new session and context per PR
  - On occasion work could be parallelized in different sessions, like generating seed data and working on the UI to display the data
  - In theory I would ask the AI agent to review PRs too, but I opted not to
  - In theory I could have used MCP servers like Context 7, but I opted not to
- You can read the basic AGENTS.md file in the project root
- AI didn't make many mistakes, minor things like not wrapping the filters on mobile even though the ask was mobile-first design, can see it in `filter-bar.tsx`
- More interestingly, it did however make suggestions I didn't agree with, both engineering and product, such as:
  - Wanting to add convenience fields in the schema `server/src/db/schema.ts` for fridge+logger_id, since loggers can be moved between fridges, unnecessary in my opinion
  - Suggesting to use `papaparse` for CSVs and `sheetjs` for XLS/X files, eventhough `sheetjs` supports both formats and would also allow us to export XLSX files later on `server/package.json`
  - Didn't validate and sanitize form data, eg. `server/src/middleware/validate.ts`
  - Didn't handle error and loading states eg. `client/src/pages/dashboard-page.tsx`
  - Didn't add a catchAll route for pages not defined explicitly in the react-router config

## Engineering Decisions

- Not using Docker, seemed unneccesary and didn't want to force reviewers to have it installed
- Not using pnpm/bun/deno, similar reason to above
- SQLite over PostgresSQL or NoSQL, similar reason to above, in production I'd choose differently, easy to migrate later
- No ORM, not needed at a project of this scale
- Schema left minimal by design given the time limitation, could add an Incident table later with a background job system like BullMQ, didn't want to over-engineer or make the response to weekly form upload be dependent on it
- Pagination is not really needed for the 24 fridges, it's mostly for UX, it sounded like there'd be more than 24 fridges in the assignment description, so seemed like a foundation worth investing in
- Tanstack Query handles caching and invalidates on upload mutations
- Filter state lives in URL, there aren't many pages and allows for sharing/recreating state more easily
- Pagination source-of-truth data state on the backend, client just handles cached version
- Other state is localized to the given page
- I tried to not implement too many features that weren't asked for, just address the pain points and edge cases that were expressed and inferred, even though I had time since from my consulting experience without a tight feedback loop a lot of work can get thrown out and also it could be an opportunity to elongate the engagement from Triolla's perspective
- Unit testing and CI are to enforce consistency, correctness, and smaller Git diffs for rapidly written AI generated code
