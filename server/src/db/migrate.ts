import type { Database } from "better-sqlite3";
import { READINGS_SCHEMA_SQL } from "./schema.js";

/**
 * Applies the readings schema. Safe to run on every open: the table uses `IF NOT EXISTS`.
 * That does not alter a `readings` table that already exists. A later column change belongs
 * here as a numbered step recorded in `schema_migrations`, still invoked from `openDatabase`.
 * There is no separate migrate command and no ORM.
 *
 * @param db - Open SQLite database
 */
export function migrate(db: Database): void {
  db.exec(READINGS_SCHEMA_SQL);
}
