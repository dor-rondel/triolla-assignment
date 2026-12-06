import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { migrate } from "./migrate.js";

/**
 * Opens SQLite and applies the schema.
 * `:memory:` stays in-process. Any other path gets its parent directory created.
 * Journal mode stays at SQLite's default (rollback) so the database is one file.
 *
 * @param filename - `:memory:` or a filesystem path
 * @returns Open database with the readings table present
 */
export function openDatabase(filename: string): Database.Database {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}
