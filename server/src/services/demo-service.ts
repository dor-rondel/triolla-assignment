/**
 * Demo helpers. Seed stays a CLI so reset does not silently reload months of rows.
 */
import type { Database } from "better-sqlite3";
import { resetAll } from "../db/repositories/readings-repo.js";

/**
 * Deletes every stored reading. Catalog config is untouched.
 *
 * @param db - Open database
 */
export function resetDemo(db: Database): void {
  resetAll(db);
}
