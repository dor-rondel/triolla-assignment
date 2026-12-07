import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "better-sqlite3";
import { openDatabase } from "../db/connection.js";
import { insertReadings } from "../db/repositories/readings-repo.js";
import type { NormalizedEntry } from "../types/entry.js";
import {
  getFridgeReadings,
  listFridgeSummaries,
} from "./fridge-query-service.js";
import { listIncidents } from "./incident-query-service.js";
import { resetDemo } from "./demo-service.js";

function entry(
  partial: Pick<NormalizedEntry, "loggerId" | "branch" | "fridge"> & {
    recordedAt: string;
    tempC: number | null;
    isError?: boolean;
  },
): NormalizedEntry {
  return {
    loggerId: partial.loggerId,
    branch: partial.branch,
    fridge: partial.fridge,
    recordedAt: partial.recordedAt,
    tempC: partial.tempC,
    isError: partial.isError ?? false,
  };
}

describe("fridge-query-service", () => {
  let db: Database;

  afterEach(() => {
    db?.close();
  });

  function seed(): Database {
    db = openDatabase(":memory:");
    insertReadings(
      db,
      [
        entry({
          loggerId: "TL-0417",
          branch: "Tel Aviv",
          fridge: "Walk-in",
          recordedAt: "2026-09-14T06:00:00",
          tempC: 4.1,
        }),
        entry({
          loggerId: "TL-0417",
          branch: "Tel Aviv",
          fridge: "Walk-in",
          recordedAt: "2026-09-14T06:15:00",
          tempC: 9.4,
        }),
        entry({
          loggerId: "TL-0417",
          branch: "Tel Aviv",
          fridge: "Walk-in",
          recordedAt: "2026-09-14T06:30:00",
          tempC: 4.3,
        }),
        entry({
          loggerId: "TL-0388",
          branch: "Rishon Lezion",
          fridge: "Cream Cakes",
          recordedAt: "2026-09-14T06:00:00",
          tempC: 4.6,
        }),
        entry({
          loggerId: "TL-0388",
          branch: "Rishon Lezion",
          fridge: "Cream Cakes",
          recordedAt: "2026-09-14T06:15:00",
          tempC: 5.4,
        }),
        entry({
          loggerId: "TL-0388",
          branch: "Rishon Lezion",
          fridge: "Cream Cakes",
          recordedAt: "2026-09-14T06:30:00",
          tempC: 6.3,
        }),
        entry({
          loggerId: "TL-0388",
          branch: "Rishon Lezion",
          fridge: "Cream Cakes",
          recordedAt: "2026-09-14T06:45:00",
          tempC: 7.1,
        }),
        entry({
          loggerId: "TL-0417",
          branch: "Tel Aviv",
          fridge: "Display 2",
          recordedAt: "2026-09-17T06:00:00",
          tempC: 3.7,
        }),
      ],
      "test.csv",
    );
    return db;
  }

  it("ranks sustained ahead of spikes and still lists a healthy fridge", () => {
    const database = seed();
    const list = listFridgeSummaries(database, { threshold: 5 });
    expect(list.total).toBe(3);
    expect(list.page).toBe(1);
    expect(list.limit).toBe(12);
    expect(list.fridges.map((row) => row.fridgeKey)).toEqual([
      "Rishon Lezion::Cream Cakes",
      "Tel Aviv::Walk-in",
      "Tel Aviv::Display 2",
    ]);
    expect(list.fridges[0]?.status).toBe("critical");
    expect(list.fridges[1]?.status).toBe("info");
    expect(list.fridges[2]?.status).toBe("ok");
    expect(list.fridges[1]?.peakTempC).toBe(9.4);
    expect(list.fridges[1]?.latestTempC).toBe(4.3);
  });

  it("classifies only readings inside from/to so later days can be healthy", () => {
    const database = seed();
    const spikeDay = listFridgeSummaries(database, {
      threshold: 5,
      from: "2026-09-14",
      to: "2026-09-14",
    });
    expect(spikeDay.fridges.map((row) => row.fridgeKey)).toEqual([
      "Rishon Lezion::Cream Cakes",
      "Tel Aviv::Walk-in",
    ]);

    const later = listFridgeSummaries(database, {
      threshold: 5,
      from: "2026-09-17",
      to: "2026-09-17",
    });
    expect(later.fridges.map((row) => row.fridgeKey)).toEqual([
      "Tel Aviv::Display 2",
    ]);
    expect(later.fridges[0]?.status).toBe("ok");

    const healthy = listFridgeSummaries(database, {
      threshold: 5,
      status: "ok",
    });
    expect(healthy.fridges.map((row) => row.fridgeKey)).toEqual([
      "Tel Aviv::Display 2",
    ]);
  });

  it("ANDs branch with incidentType and pages after sort", () => {
    const database = seed();
    const spikes = listFridgeSummaries(database, {
      threshold: 5,
      incidentType: "spike",
    });
    expect(spikes.fridges.map((row) => row.fridgeKey)).toEqual([
      "Tel Aviv::Walk-in",
    ]);

    const rishonSustained = listFridgeSummaries(database, {
      threshold: 5,
      branch: "Rishon Lezion",
      incidentType: "sustained",
    });
    expect(rishonSustained.fridges.map((row) => row.fridgeKey)).toEqual([
      "Rishon Lezion::Cream Cakes",
    ]);

    const rishonSpike = listFridgeSummaries(database, {
      threshold: 5,
      branch: "Rishon Lezion",
      incidentType: "spike",
    });
    expect(rishonSpike).toMatchObject({
      fridges: [],
      total: 0,
      page: 1,
      limit: 12,
    });

    const page2 = listFridgeSummaries(database, {
      threshold: 5,
      page: 2,
      limit: 1,
    });
    expect(page2).toMatchObject({ total: 3, page: 2, limit: 1 });
    expect(page2.fridges.map((row) => row.fridgeKey)).toEqual([
      "Tel Aviv::Walk-in",
    ]);

    const pastEnd = listFridgeSummaries(database, {
      threshold: 5,
      page: 4,
      limit: 1,
    });
    expect(pastEnd).toEqual({
      fridges: [],
      total: 3,
      page: 4,
      limit: 1,
    });
  });

  it("Healthy ignores threshold so a cool pastry still matches", () => {
    const database = seed();
    insertReadings(
      database,
      [
        entry({
          loggerId: "TL-1301",
          branch: "Modiin",
          fridge: "Walk-in",
          recordedAt: "2026-12-07T06:00:00",
          tempC: 9.6,
        }),
        entry({
          loggerId: "TL-1302",
          branch: "Modiin",
          fridge: "Pastry",
          recordedAt: "2026-12-07T06:00:00",
          tempC: 4.0,
        }),
      ],
      "modiin.csv",
    );
    const window = {
      from: "2026-12-01",
      to: "2026-12-07",
      branch: "Modiin",
      threshold: 9,
    };
    const all = listFridgeSummaries(database, window);
    expect(all.fridges.map((row) => row.fridgeKey)).toEqual([
      "Modiin::Walk-in",
      "Modiin::Pastry",
    ]);
    const healthy = listFridgeSummaries(database, {
      ...window,
      status: "ok",
    });
    expect(healthy.fridges.map((row) => row.fridgeKey)).toEqual([
      "Modiin::Pastry",
    ]);
    expect(healthy.fridges[0]?.peakTempC).toBe(4);
  });

  it("drops a below-threshold gap fridge even on the Gaps filter", () => {
    const database = seed();
    insertReadings(
      database,
      [
        entry({
          loggerId: "TL-0512",
          branch: "Jerusalem",
          fridge: "Walk-in",
          recordedAt: "2026-09-14T06:15:00",
          tempC: 4.1,
        }),
        entry({
          loggerId: "TL-0512",
          branch: "Jerusalem",
          fridge: "Walk-in",
          recordedAt: "2026-09-14T08:30:00",
          tempC: 4.2,
        }),
      ],
      "gap.csv",
    );
    const gaps = listFridgeSummaries(database, {
      threshold: 5,
      incidentType: "gap",
    });
    expect(gaps.fridges.map((row) => row.fridgeKey)).not.toContain(
      "Jerusalem::Walk-in",
    );
  });

  it("does not treat a 6.3 peak as a breach at threshold 7", () => {
    const database = seed();
    const incidents = listIncidents(database, {
      threshold: 7,
      branch: "Rishon Lezion",
    });
    expect(incidents.some((row) => row.peakTempC === 6.3)).toBe(false);
  });

  it("returns incidents and a time window on detail", () => {
    const database = seed();
    const detail = getFridgeReadings(database, "Tel Aviv", "Walk-in", {
      from: "2026-09-14T06:15:00",
      to: "2026-09-14T06:15:00",
    });
    expect(detail?.readings).toHaveLength(1);
    expect(detail?.readings[0]?.tempC).toBe(9.4);

    const incidents = listIncidents(database, {
      threshold: 5,
      incidentType: "spike",
      branch: "tel aviv",
    });
    expect(incidents).toHaveLength(1);
    expect(incidents[0]?.kind).toBe("spike");
  });

  it("resetDemo empties fridge list", () => {
    const database = seed();
    resetDemo(database);
    expect(listFridgeSummaries(database)).toEqual({
      fridges: [],
      total: 0,
      page: 1,
      limit: 12,
    });
  });
});
