/**
 * Writes sample-data files and loads the combined history into SQLite (seed only;
 * the app UI is weekly per-location upload).
 *
 * Usage: `npm run seed -w server`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveDbPath } from "../src/config.js";
import { openDatabase } from "../src/db/connection.js";
import { resetDemo } from "../src/services/demo-service.js";
import { ingestHistorical } from "../src/services/ingest-service.js";
import {
  buildCombinedWeekCsv,
  buildRawLoggerCsv,
} from "../src/util/sample-week.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../..");
const sampleDir = join(repoRoot, "sample-data");

/**
 * Regenerates sample files, wipes readings, and loads the combined history.
 */
function main(): void {
  mkdirSync(sampleDir, { recursive: true });
  const combined = buildCombinedWeekCsv();
  writeFileSync(join(sampleDir, "combined-week.csv"), combined);
  writeFileSync(
    join(sampleDir, "messy-haifa-fahrenheit.csv"),
    buildRawLoggerCsv([38.3, 39.0, "ERR", 3.8]),
  );
  writeFileSync(
    join(sampleDir, "messy-raw-logger.csv"),
    buildRawLoggerCsv([3.8, 3.9]),
  );

  const db = openDatabase(resolveDbPath());
  resetDemo(db);
  const result = ingestHistorical(db, [
    {
      buffer: Buffer.from(combined, "utf8"),
      originalFilename: "combined-week.csv",
    },
  ]);
  db.close();

  if (!result.ok) {
    console.error(result.reason);
    process.exitCode = 1;
    return;
  }
  console.log(
    `Seeded ${result.inserted} readings (${result.skippedDuplicates} duplicates skipped)`,
  );
}

main();
