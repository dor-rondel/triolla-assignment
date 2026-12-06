import type { Database } from "better-sqlite3";
import type { NormalizedEntry, StoredReading } from "../../models/entry.js";

/**
 * How many rows {@link insertReadings} wrote versus skipped as duplicates.
 *
 * @property inserted - Rows newly stored
 * @property skippedDuplicates - Rows ignored because `(loggerId, recordedAt)` was already stored
 */
export type InsertReadingsResult = {
  inserted: number;
  skippedDuplicates: number;
};

/**
 * A fridge that has at least one stored reading.
 */
export type FridgeName = {
  branch: string;
  fridge: string;
};

type ReadingRow = {
  logger_id: string;
  branch: string;
  fridge: string;
  recorded_at: string;
  temp_c: number | null;
  is_error: number;
  source_file: string;
};

const READING_COLUMNS = `
  logger_id, branch, fridge, recorded_at, temp_c, is_error, source_file
`;

/**
 * Inserts readings in one transaction. A repeat of `(loggerId, recordedAt)` is ignored.
 * The first stored temperature, fridge, and source file stay in place.
 *
 * @param db - Open database
 * @param entries - Canonical rows. Callers should already have dropped rejected lines.
 * @param sourceFile - Original filename shared by this batch. Use `""` when unknown.
 * @returns Inserted and skipped counts. Skipped includes duplicates inside `entries`.
 */
export function insertReadings(
  db: Database,
  entries: readonly NormalizedEntry[],
  sourceFile: string,
): InsertReadingsResult {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO readings (
      logger_id, branch, fridge, recorded_at, temp_c, is_error, source_file
    ) VALUES (
      @loggerId, @branch, @fridge, @recordedAt, @tempC, @isError, @sourceFile
    )
  `);

  const write = db.transaction((rows: readonly NormalizedEntry[]) => {
    let inserted = 0;
    for (const entry of rows) {
      const result = insert.run({
        loggerId: entry.loggerId,
        branch: entry.branch,
        fridge: entry.fridge,
        recordedAt: entry.recordedAt,
        tempC: entry.tempC,
        isError: entry.isError ? 1 : 0,
        sourceFile,
      });
      inserted += result.changes;
    }
    return {
      inserted,
      skippedDuplicates: rows.length - inserted,
    };
  });

  return write(entries);
}

/**
 * Readings for one fridge, oldest first.
 * Does not include another fridge that reused the same logger.
 *
 * @param db - Open database
 * @param branch - Already name-normalized branch
 * @param fridge - Already name-normalized fridge
 * @returns Stored rows ordered by `recordedAt`
 */
export function getReadingsByFridge(
  db: Database,
  branch: string,
  fridge: string,
): StoredReading[] {
  const rows = db
    .prepare(
      `SELECT ${READING_COLUMNS}
       FROM readings
       WHERE branch = ? AND fridge = ?
       ORDER BY recorded_at ASC, logger_id ASC`,
    )
    .all(branch, fridge) as ReadingRow[];
  return rows.map(toStoredReading);
}

/**
 * Distinct fridges that have readings, sorted by branch then fridge.
 *
 * @param db - Open database
 * @returns One entry per branch + fridge pair
 */
export function listFridges(db: Database): FridgeName[] {
  return db
    .prepare(
      `SELECT DISTINCT branch, fridge
       FROM readings
       ORDER BY branch ASC, fridge ASC`,
    )
    .all() as FridgeName[];
}

/**
 * Newest reading for a logger. Raw uploads (time + temp only) use this branch and fridge
 * as the suggestion. Returns null when the logger has never been stored.
 *
 * @param db - Open database
 * @param loggerId - Already normalized logger id
 * @returns Latest row, or null
 */
export function getLatestForLogger(
  db: Database,
  loggerId: string,
): StoredReading | null {
  const row = db
    .prepare(
      `SELECT ${READING_COLUMNS}
       FROM readings
       WHERE logger_id = ?
       ORDER BY recorded_at DESC
       LIMIT 1`,
    )
    .get(loggerId) as ReadingRow | undefined;
  return row ? toStoredReading(row) : null;
}

/**
 * Deletes every reading. Used by tests and, later, the demo reset.
 *
 * @param db - Open database
 */
export function resetAll(db: Database): void {
  db.prepare("DELETE FROM readings").run();
}

/**
 * @param row - SQLite readings row
 * @returns App reading with `isError` as a boolean
 */
function toStoredReading(row: ReadingRow): StoredReading {
  return {
    loggerId: row.logger_id,
    branch: row.branch,
    fridge: row.fridge,
    recordedAt: row.recorded_at,
    tempC: row.temp_c,
    isError: row.is_error === 1,
    sourceFile: row.source_file,
  };
}
