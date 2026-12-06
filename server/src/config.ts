import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/**
 * SQLite file for a long-running server process.
 * Tests pass `:memory:` straight to `openDatabase` and do not call this.
 *
 * @returns `SQLITE_PATH` when set (resolved from the process cwd), otherwise `server/data/app.db`
 */
export function resolveDbPath(): string {
  const override = process.env.SQLITE_PATH?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(serverRoot, "data", "app.db");
}
