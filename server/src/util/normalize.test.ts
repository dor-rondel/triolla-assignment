import { describe, expect, it } from "vitest";
import { fridgeKey } from "./fridge-key.js";
import {
  FAHRENHEIT_INFERENCE_MIN,
  normalizeEntries,
  normalizeEntry,
} from "./normalize.js";
import type { RawEntry } from "../models/entry.js";

function raw(overrides: Partial<RawEntry> = {}): RawEntry {
  return {
    loggerId: "TL-0231",
    branch: "Haifa",
    fridge: "Dairy",
    recordedAt: "2026-09-14 06:00",
    temperature: 4.1,
    ...overrides,
  };
}

function accepted(overrides: Partial<RawEntry> = {}) {
  const result = normalizeEntry(raw(overrides));
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(result.reason);
  }
  return result.entry;
}

describe("normalizeEntry", () => {
  it("title-cases names and uppercases logger ids", () => {
    const entry = accepted({
      loggerId: "tl-0417",
      branch: "tel aviv",
      fridge: "Display 2",
    });
    expect(entry.loggerId).toBe("TL-0417");
    expect(entry.branch).toBe("Tel Aviv");
    expect(entry.fridge).toBe("Display 2");
    expect(fridgeKey(entry.branch, entry.fridge)).toBe("Tel Aviv::Display 2");
  });

  it("keeps hyphenated fridge labels readable (`Walk-in`)", () => {
    expect(accepted({ fridge: "Walk-in" }).fridge).toBe("Walk-in");
    expect(accepted({ fridge: "  HAIFA   DAIRY " }).fridge).toBe("Haifa Dairy");
  });

  it("normalizes ISO and DD/MM/YYYY timestamps to the same canonical value", () => {
    expect(accepted({ recordedAt: "2026-09-14 06:00" }).recordedAt).toBe(
      "2026-09-14T06:00:00",
    );
    expect(accepted({ recordedAt: "14/09/2026 06:00" }).recordedAt).toBe(
      "2026-09-14T06:00:00",
    );
    expect(accepted({ recordedAt: "2026-09-14T06:00:00" }).recordedAt).toBe(
      "2026-09-14T06:00:00",
    );
  });

  it("converts Haifa Fahrenheit samples without treating 9.4°C as °F", () => {
    expect(accepted({ temperature: 38.3 }).tempC).toBe(3.5);
    expect(accepted({ temperature: 39.0 }).tempC).toBe(3.9);
    expect(accepted({ temperature: 9.4 }).tempC).toBe(9.4);
    expect(FAHRENHEIT_INFERENCE_MIN).toBe(32);
  });

  it("records ERR, blank, and non-numeric values as errors instead of 0", () => {
    expect(accepted({ temperature: "ERR" })).toMatchObject({
      tempC: null,
      isError: true,
    });
    expect(accepted({ temperature: "err" }).isError).toBe(true);
    expect(accepted({ temperature: "" }).isError).toBe(true);
    expect(accepted({ temperature: "  " }).isError).toBe(true);
    expect(accepted({ temperature: null }).isError).toBe(true);
    expect(accepted({ temperature: "n/a" }).isError).toBe(true);
    expect(accepted({ temperature: 0 })).toMatchObject({
      tempC: 0,
      isError: false,
    });
  });

  it("honors an explicit unit override", () => {
    expect(accepted({ temperature: 38.3, unit: "C" }).tempC).toBe(38.3);
    expect(accepted({ temperature: 39, unit: "F" }).tempC).toBe(3.9);
  });

  it("keeps relocated loggers on distinct branch+fridge identities", () => {
    const walkIn = accepted({
      loggerId: "TL-0417",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      temperature: 4.1,
    });
    const display = accepted({
      loggerId: "tl-0417",
      branch: "tel aviv",
      fridge: "Display 2",
      recordedAt: "2026-09-17 06:00",
      temperature: 3.7,
    });

    expect(walkIn.loggerId).toBe(display.loggerId);
    expect(fridgeKey(walkIn.branch, walkIn.fridge)).not.toBe(
      fridgeKey(display.branch, display.fridge),
    );
  });

  it("rejects missing identity or time with a reason instead of throwing or storing", () => {
    expect(normalizeEntry(raw({ loggerId: " " }))).toMatchObject({
      ok: false,
      reason: "Missing logger id",
    });
    expect(normalizeEntry(raw({ branch: "" })).ok).toBe(false);
    expect(normalizeEntry(raw({ fridge: "" })).ok).toBe(false);
    expect(normalizeEntry(raw({ fridge: "  " })).ok).toBe(false);
    expect(normalizeEntry(raw({ recordedAt: "" })).ok).toBe(false);
    expect(normalizeEntry(raw({ recordedAt: "09-14-2026 06:00" })).ok).toBe(
      false,
    );
    expect(normalizeEntry(raw({ recordedAt: "31/02/2026 06:00" })).ok).toBe(
      false,
    );

    const badTime = normalizeEntry(raw({ recordedAt: "not a date" }));
    expect(badTime.ok).toBe(false);
    if (badTime.ok) {
      return;
    }
    expect(badTime.reason).toMatch(/Unrecognized timestamp/);
  });
});

describe("normalizeEntries", () => {
  it("sorts out-of-order TL-0417 rows chronologically", () => {
    const { entries, rejected } = normalizeEntries([
      raw({
        loggerId: "TL-0417",
        recordedAt: "2026-09-14 06:15",
        temperature: 9.4,
      }),
      raw({
        loggerId: "TL-0417",
        recordedAt: "2026-09-14 06:30",
        temperature: 4.3,
      }),
      raw({
        loggerId: "TL-0417",
        recordedAt: "2026-09-14 05:45",
        temperature: 4.1,
      }),
    ]);

    expect(rejected).toEqual([]);
    expect(entries.map((row) => row.recordedAt)).toEqual([
      "2026-09-14T05:45:00",
      "2026-09-14T06:15:00",
      "2026-09-14T06:30:00",
    ]);
    expect(entries.map((row) => row.tempC)).toEqual([4.1, 9.4, 4.3]);
  });

  it("keeps valid rows when a sibling row has a bad timestamp", () => {
    const { entries, rejected } = normalizeEntries([
      raw({ recordedAt: "2026-09-14 06:00", temperature: 4.1 }),
      raw({ recordedAt: "bogus", temperature: 4.2 }),
      raw({ recordedAt: "2026-09-14 06:15", temperature: "ERR" }),
    ]);

    expect(entries).toHaveLength(2);
    expect(entries[1]?.isError).toBe(true);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({ index: 1 });
  });
});
