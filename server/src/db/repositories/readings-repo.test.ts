import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "better-sqlite3";
import type { NormalizedEntry } from "../../models/entry.js";
import { migrate } from "../migrate.js";
import { openDatabase } from "../connection.js";
import {
  getLatestForLogger,
  getReadingsByFridge,
  insertReadings,
  listFridges,
  resetAll,
} from "./readings-repo.js";

function entry(overrides: Partial<NormalizedEntry> = {}): NormalizedEntry {
  return {
    loggerId: "TL-0417",
    branch: "Tel Aviv",
    fridge: "Walk-in",
    recordedAt: "2026-09-14T06:00:00",
    tempC: 4.1,
    isError: false,
    ...overrides,
  };
}

describe("readings repository", () => {
  let db: Database;

  afterEach(() => {
    db?.close();
  });

  function open(): Database {
    db = openDatabase(":memory:");
    return db;
  }

  it("ignores a duplicate logger timestamp and keeps the first temperature", () => {
    const database = open();
    const first = insertReadings(
      database,
      [entry({ tempC: 4.1, fridge: "Walk-in" })],
      "week-1.csv",
    );
    const second = insertReadings(
      database,
      [
        entry({
          tempC: 9.9,
          fridge: "Display 2",
          recordedAt: "2026-09-14T06:00:00",
        }),
      ],
      "week-1-again.csv",
    );

    expect(first).toEqual({ inserted: 1, skippedDuplicates: 0 });
    expect(second).toEqual({ inserted: 0, skippedDuplicates: 1 });

    const stored = getReadingsByFridge(database, "Tel Aviv", "Walk-in");
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      tempC: 4.1,
      fridge: "Walk-in",
      sourceFile: "week-1.csv",
    });
    expect(getReadingsByFridge(database, "Tel Aviv", "Display 2")).toEqual([]);
  });

  it("counts a duplicate inside the same batch as skipped", () => {
    const database = open();
    const result = insertReadings(
      database,
      [entry(), entry({ tempC: 8 })],
      "dup.csv",
    );
    expect(result).toEqual({ inserted: 1, skippedDuplicates: 1 });
  });

  it("stores an ERR reading with a null temperature", () => {
    const database = open();
    insertReadings(
      database,
      [
        entry({
          loggerId: "TL-0231",
          branch: "Haifa",
          fridge: "Dairy",
          recordedAt: "2026-09-14T06:30:00",
          tempC: null,
          isError: true,
        }),
      ],
      "haifa.csv",
    );

    expect(getReadingsByFridge(database, "Haifa", "Dairy")).toEqual([
      {
        loggerId: "TL-0231",
        branch: "Haifa",
        fridge: "Dairy",
        recordedAt: "2026-09-14T06:30:00",
        tempC: null,
        isError: true,
        sourceFile: "haifa.csv",
      },
    ]);
  });

  it("keeps Walk-in and Display 2 histories separate for the same logger", () => {
    const database = open();
    insertReadings(
      database,
      [
        entry({ recordedAt: "2026-09-14T06:15:00", tempC: 9.4 }),
        entry({ recordedAt: "2026-09-14T06:00:00", tempC: 4.1 }),
        entry({
          fridge: "Display 2",
          recordedAt: "2026-09-17T06:00:00",
          tempC: 3.7,
        }),
      ],
      "tel-aviv.csv",
    );

    expect(getReadingsByFridge(database, "Tel Aviv", "Walk-in")).toMatchObject([
      { recordedAt: "2026-09-14T06:00:00", tempC: 4.1 },
      { recordedAt: "2026-09-14T06:15:00", tempC: 9.4 },
    ]);
    expect(
      getReadingsByFridge(database, "Tel Aviv", "Display 2"),
    ).toMatchObject([{ recordedAt: "2026-09-17T06:00:00", tempC: 3.7 }]);
    expect(listFridges(database)).toEqual([
      { branch: "Tel Aviv", fridge: "Display 2" },
      { branch: "Tel Aviv", fridge: "Walk-in" },
    ]);
  });

  it("suggests the latest fridge for a logger and null when the logger is new", () => {
    const database = open();
    insertReadings(
      database,
      [
        entry({ recordedAt: "2026-09-14T06:00:00", fridge: "Walk-in" }),
        entry({
          recordedAt: "2026-09-17T06:00:00",
          fridge: "Display 2",
          tempC: 3.7,
        }),
      ],
      "move.csv",
    );

    expect(getLatestForLogger(database, "TL-0417")).toMatchObject({
      branch: "Tel Aviv",
      fridge: "Display 2",
      recordedAt: "2026-09-17T06:00:00",
      sourceFile: "move.csv",
    });
    expect(getLatestForLogger(database, "TL-9999")).toBeNull();
  });

  it("resetAll removes every reading", () => {
    const database = open();
    insertReadings(database, [entry()], "week.csv");
    resetAll(database);
    expect(listFridges(database)).toEqual([]);
    expect(getLatestForLogger(database, "TL-0417")).toBeNull();
  });

  it("applies the schema twice without error", () => {
    const database = open();
    expect(() => migrate(database)).not.toThrow();
  });
});
