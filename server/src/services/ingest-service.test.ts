import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Database } from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "../db/connection.js";
import {
  getReadingsByFridge,
  listFridges,
} from "../db/repositories/readings-repo.js";
import type { UploadFile } from "../types/upload.js";
import { ingestFiles, previewFiles } from "./ingest-service.js";

const fixturesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../parse/fixtures",
);

function load(name: string): UploadFile {
  return {
    buffer: readFileSync(join(fixturesDir, name)),
    originalFilename: name,
  };
}

describe("ingest-service", () => {
  let db: Database;

  afterEach(() => {
    db?.close();
  });

  function open(): Database {
    db = openDatabase(":memory:");
    return db;
  }

  it("previews mixed files as combined vs raw without guessing identity", () => {
    const result = previewFiles([
      load("combined-reordered.csv"),
      load("raw-logger.csv"),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.files).toEqual([
      expect.objectContaining({
        filename: "combined-reordered.csv",
        kind: "combined",
        rowCount: 5,
      }),
      expect.objectContaining({
        filename: "raw-logger.csv",
        kind: "raw",
        rowCount: 2,
      }),
    ]);
  });

  it("persists a mixed batch when raw files have assignments", () => {
    const database = open();
    const result = ingestFiles(
      database,
      [load("combined-reordered.csv"), load("raw-logger.csv")],
      {
        "raw-logger.csv": {
          branch: "Jerusalem",
          loggerId: "TL-0999",
          fridge: "Pastry",
        },
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.inserted).toBeGreaterThan(0);
    expect(listFridges(database)).toEqual(
      expect.arrayContaining([
        { branch: "Haifa", fridge: "Dairy" },
        { branch: "Jerusalem", fridge: "Pastry" },
      ]),
    );

    const pastry = getReadingsByFridge(database, "Jerusalem", "Pastry");
    expect(pastry).toHaveLength(2);
    expect(pastry[0]).toMatchObject({
      loggerId: "TL-0999",
      tempC: 3.8,
      sourceFile: "raw-logger.csv",
    });

    const haifa = getReadingsByFridge(database, "Haifa", "Dairy");
    const errRow = haifa.find((row) => row.isError);
    expect(errRow).toMatchObject({ tempC: null, isError: true });
  });

  it("writes nothing when a raw file is missing assignments", () => {
    const database = open();
    const result = ingestFiles(
      database,
      [load("combined-reordered.csv"), load("raw-logger.csv")],
      {},
    );

    expect(result).toMatchObject({
      ok: false,
      missingAssignments: ["raw-logger.csv"],
    });
    expect(listFridges(database)).toEqual([]);
  });

  it("skips duplicates on a second ingest of the same files", () => {
    const database = open();
    const files = [load("combined-reordered.csv")];
    const first = ingestFiles(database, files, {});
    const second = ingestFiles(database, files, {});

    expect(first.ok && first.inserted).toBeGreaterThan(0);
    expect(second).toMatchObject({
      ok: true,
      inserted: 0,
      skippedDuplicates: first.ok ? first.inserted : 0,
    });
  });

  it("fails the batch when one file cannot be parsed", () => {
    const database = open();
    const result = ingestFiles(
      database,
      [load("combined-reordered.csv"), load("garbage.csv")],
      {},
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.filename).toBe("garbage.csv");
    expect(listFridges(database)).toEqual([]);
  });
});
