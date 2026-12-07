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
import {
  ingestHistorical,
  ingestWeekly,
  previewFiles,
  sanitizeUploadFilename,
} from "./ingest-service.js";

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

  it("weekly ingest stamps catalog identity onto a raw dump", () => {
    const database = open();
    const result = ingestWeekly(
      database,
      [load("raw-logger.csv")],
      "Jerusalem",
      {
        "raw-logger.csv": { fridge: "Dairy", loggerId: "TL-0512" },
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.inserted).toBe(2);
    const dairy = getReadingsByFridge(database, "Jerusalem", "Dairy");
    expect(dairy).toHaveLength(2);
    expect(dairy[0]).toMatchObject({
      loggerId: "TL-0512",
      branch: "Jerusalem",
      fridge: "Dairy",
    });
  });

  it("weekly ingest allows a bakery logger that moved to another fridge", () => {
    const database = open();
    const result = ingestWeekly(database, [load("raw-logger.csv")], "Haifa", {
      "raw-logger.csv": { fridge: "Walk-in", loggerId: "TL-0231" },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(listFridges(database)).toEqual([
      { branch: "Haifa", fridge: "Walk-in" },
    ]);
  });

  it("rejects a logger from another bakery", () => {
    const database = open();
    const result = ingestWeekly(database, [load("raw-logger.csv")], "Haifa", {
      "raw-logger.csv": { fridge: "Walk-in", loggerId: "TL-0417" },
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.reason).toMatch(/not a Haifa logger/i);
    expect(listFridges(database)).toEqual([]);
  });

  it("rejects using the same logger on two fridges in one upload", () => {
    const database = open();
    const result = ingestWeekly(
      database,
      [
        { ...load("raw-logger.csv"), originalFilename: "walk-in.csv" },
        { ...load("raw-logger.csv"), originalFilename: "dairy.csv" },
      ],
      "Haifa",
      {
        "walk-in.csv": { fridge: "Walk-in", loggerId: "TL-0231" },
        "dairy.csv": { fridge: "Dairy", loggerId: "TL-0231" },
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.reason).toMatch(/already used/i);
    expect(listFridges(database)).toEqual([]);
  });

  it("names the assigned logger when a weekly file is missing Time or Temp", () => {
    const database = open();
    const result = ingestWeekly(database, [load("garbage.csv")], "Haifa", {
      "garbage.csv": { fridge: "Dairy", loggerId: "TL-0231" },
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.reason).toBe(
      "Logger TL-0231: Missing required Time or Temp column",
    );
    expect(result.fileErrors).toEqual([
      {
        filename: "garbage.csv",
        reason: "Missing required Time or Temp column",
        loggerId: "TL-0231",
        fridge: "Dairy",
      },
    ]);
    expect(listFridges(database)).toEqual([]);
  });

  it("lists every logger when several weekly files cannot be parsed", () => {
    const database = open();
    const result = ingestWeekly(
      database,
      [
        { ...load("garbage.csv"), originalFilename: "dairy.csv" },
        { ...load("garbage.csv"), originalFilename: "walk-in.csv" },
      ],
      "Haifa",
      {
        "dairy.csv": { fridge: "Dairy", loggerId: "TL-0231" },
        "walk-in.csv": { fridge: "Walk-in", loggerId: "TL-0233" },
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.reason).toBe(
      "Could not read files for Logger TL-0231, Logger TL-0233.",
    );
    expect(result.fileErrors).toEqual([
      expect.objectContaining({ loggerId: "TL-0231", fridge: "Dairy" }),
      expect.objectContaining({ loggerId: "TL-0233", fridge: "Walk-in" }),
    ]);
    expect(listFridges(database)).toEqual([]);
  });

  it("rejects combined sheets on the weekly path", () => {
    const database = open();
    const result = ingestWeekly(
      database,
      [load("combined-reordered.csv")],
      "Haifa",
      {
        "combined-reordered.csv": { fridge: "Dairy", loggerId: "TL-0231" },
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.reason).toMatch(/time and temperature/i);
    expect(listFridges(database)).toEqual([]);
  });

  it("historical ingest rejects raw dumps and persists combined sheets", () => {
    const database = open();
    const raw = ingestHistorical(database, [load("raw-logger.csv")]);
    expect(raw.ok).toBe(false);
    expect(listFridges(database)).toEqual([]);

    const combined = ingestHistorical(database, [
      load("combined-reordered.csv"),
    ]);
    expect(combined.ok).toBe(true);
    expect(listFridges(database)).toEqual(
      expect.arrayContaining([
        { branch: "Haifa", fridge: "Dairy" },
        { branch: "Tel Aviv", fridge: "Walk-in" },
      ]),
    );

    const haifa = getReadingsByFridge(database, "Haifa", "Dairy");
    const errRow = haifa.find((row) => row.isError);
    expect(errRow).toMatchObject({ tempC: null, isError: true });
  });

  it("skips duplicates on a second historical ingest", () => {
    const database = open();
    const files = [load("combined-reordered.csv")];
    const first = ingestHistorical(database, files);
    const second = ingestHistorical(database, files);

    expect(first.ok && first.inserted).toBeGreaterThan(0);
    expect(second).toMatchObject({
      ok: true,
      inserted: 0,
      skippedDuplicates: first.ok ? first.inserted : 0,
    });
  });

  it("fails the batch when one file cannot be parsed", () => {
    const database = open();
    const result = ingestHistorical(database, [
      load("combined-reordered.csv"),
      load("garbage.csv"),
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.filename).toBe("garbage.csv");
    expect(listFridges(database)).toEqual([]);
  });

  it("uses basename only for assignment keys", () => {
    expect(sanitizeUploadFilename("../../raw-logger.csv")).toBe(
      "raw-logger.csv",
    );
    expect(sanitizeUploadFilename("..")).toBe("");
  });
});
