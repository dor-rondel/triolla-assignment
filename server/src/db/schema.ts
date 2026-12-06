/**
 * Readings table. Fridge identity is `branch` + `fridge` on each row.
 * `UNIQUE (logger_id, recorded_at)` is the idempotency key: the first write wins.
 * There is no incidents table and no logger-assignment table.
 */
export const READINGS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS readings (
  id INTEGER PRIMARY KEY,
  logger_id TEXT NOT NULL,
  branch TEXT NOT NULL,
  fridge TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  temp_c REAL,
  is_error INTEGER NOT NULL CHECK (is_error IN (0, 1)),
  source_file TEXT NOT NULL DEFAULT '',
  UNIQUE (logger_id, recorded_at)
);
`;
