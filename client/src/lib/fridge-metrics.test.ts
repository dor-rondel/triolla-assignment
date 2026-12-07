import { describe, expect, it } from "vitest";
import type { Incident } from "../types/incident";
import type { StoredReading } from "../types/reading";
import {
  latestReading,
  peakTempC,
  sortIncidentsForReview,
  toChartPoints,
  worstSustainedDurationMs,
} from "./fridge-metrics";

const reading = (
  recordedAt: string,
  tempC: number | null,
  isError = false,
): StoredReading => ({
  loggerId: "TL-0417",
  branch: "Tel Aviv",
  fridge: "Walk-in",
  recordedAt,
  tempC,
  isError,
  sourceFile: "seed.csv",
});

describe("peakTempC", () => {
  it("skips ERR and never treats missing as 0", () => {
    expect(
      peakTempC([
        reading("2026-12-01T06:00:00", 4.1),
        reading("2026-12-01T06:15:00", null, true),
        reading("2026-12-01T06:30:00", 9.4),
      ]),
    ).toBe(9.4);
    expect(peakTempC([reading("2026-12-01T06:00:00", null, true)])).toBeNull();
  });
});

describe("latestReading", () => {
  it("returns the last chronological sample", () => {
    const last = reading("2026-12-01T06:30:00", null, true);
    expect(latestReading([reading("2026-12-01T06:00:00", 4.1), last])).toEqual(
      last,
    );
  });
});

describe("worstSustainedDurationMs", () => {
  it("ignores spikes and gaps", () => {
    const incidents: Incident[] = [
      {
        kind: "spike",
        branch: "Tel Aviv",
        fridge: "Walk-in",
        loggerId: "TL-0417",
        startedAt: "2026-12-01T06:15:00",
        endedAt: "2026-12-01T06:15:00",
        durationMs: 0,
        peakTempC: 9.4,
        readingCount: 1,
        threshold: 5,
      },
      {
        kind: "sustained",
        branch: "Tel Aviv",
        fridge: "Walk-in",
        loggerId: "TL-0417",
        startedAt: "2026-12-02T06:00:00",
        endedAt: "2026-12-02T06:45:00",
        durationMs: 45 * 60_000,
        peakTempC: 7.1,
        readingCount: 4,
        threshold: 5,
      },
    ];
    expect(worstSustainedDurationMs(incidents)).toBe(45 * 60_000);
    expect(worstSustainedDurationMs(incidents.slice(0, 1))).toBeNull();
  });
});

describe("sortIncidentsForReview", () => {
  it("puts sustained before door-open", () => {
    const spike: Incident = {
      kind: "spike",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      loggerId: "TL-0417",
      startedAt: "2026-12-01T06:00:00",
      endedAt: "2026-12-01T06:00:00",
      durationMs: 0,
      peakTempC: 9.4,
      readingCount: 1,
      threshold: 5,
    };
    const sustained: Incident = {
      ...spike,
      kind: "sustained",
      startedAt: "2026-12-02T06:00:00",
      endedAt: "2026-12-02T06:30:00",
      durationMs: 30 * 60_000,
    };
    expect(
      sortIncidentsForReview([spike, sustained]).map((row) => row.kind),
    ).toEqual(["sustained", "spike"]);
  });
});

describe("toChartPoints", () => {
  it("nulls temperature on ERR so the line does not plot 0", () => {
    expect(
      toChartPoints([
        reading("2026-12-01T06:00:00", 4.1),
        reading("2026-12-01T06:15:00", null, true),
      ]),
    ).toEqual([
      { recordedAt: "2026-12-01T06:00:00", tempC: 4.1, isError: false },
      { recordedAt: "2026-12-01T06:15:00", tempC: null, isError: true },
    ]);
  });
});
