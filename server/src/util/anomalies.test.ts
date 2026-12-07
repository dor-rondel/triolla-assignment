import { describe, expect, it } from "vitest";
import type { NormalizedEntry } from "../types/entry.js";
import { classifyAnomalies } from "./anomalies.js";
import { DEFAULT_THRESHOLD, EXPECTED_INTERVAL_MS } from "./constants.js";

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

/** 15-minute steps from 06:00 on 2026-09-14. */
function atMinute(
  minute: number,
  extra: Partial<NormalizedEntry> = {},
): NormalizedEntry {
  const hour = 6 + Math.floor(minute / 60);
  const min = minute % 60;
  return entry({
    recordedAt: `2026-09-14T${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`,
    ...extra,
  });
}

describe("classifyAnomalies", () => {
  it("flags TL-0417 4.1 → 9.4 → 4.3 as a door-open spike", () => {
    const incidents = classifyAnomalies([
      atMinute(0, { tempC: 4.1 }),
      atMinute(15, { tempC: 9.4 }),
      atMinute(30, { tempC: 4.3 }),
    ]);

    expect(incidents).toHaveLength(1);
    expect(incidents[0]).toMatchObject({
      kind: "spike",
      loggerId: "TL-0417",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      startedAt: "2026-09-14T06:15:00",
      endedAt: "2026-09-14T06:15:00",
      durationMs: 0,
      peakTempC: 9.4,
      readingCount: 1,
      threshold: DEFAULT_THRESHOLD,
    });
  });

  it("flags TL-0388 consecutive warming as a sustained breach starting at first sample above threshold", () => {
    const incidents = classifyAnomalies([
      atMinute(0, {
        loggerId: "TL-0388",
        branch: "Rishon Lezion",
        fridge: "Cream Cakes",
        tempC: 4.6,
      }),
      atMinute(15, {
        loggerId: "TL-0388",
        branch: "Rishon Lezion",
        fridge: "Cream Cakes",
        tempC: 5.4,
      }),
      atMinute(30, {
        loggerId: "TL-0388",
        branch: "Rishon Lezion",
        fridge: "Cream Cakes",
        tempC: 6.3,
      }),
      atMinute(45, {
        loggerId: "TL-0388",
        branch: "Rishon Lezion",
        fridge: "Cream Cakes",
        tempC: 7.1,
      }),
    ]);

    expect(incidents).toEqual([
      expect.objectContaining({
        kind: "sustained",
        loggerId: "TL-0388",
        startedAt: "2026-09-14T06:15:00",
        endedAt: "2026-09-14T06:45:00",
        durationMs: 30 * 60 * 1000,
        peakTempC: 7.1,
        readingCount: 3,
      }),
    ]);
  });

  it("flags the TL-0512 Jerusalem 06:15 → 08:30 jump as a gap", () => {
    const incidents = classifyAnomalies([
      entry({
        loggerId: "TL-0512",
        branch: "Jerusalem",
        fridge: "Dairy",
        recordedAt: "2026-09-14T06:15:00",
        tempC: 3.9,
      }),
      entry({
        loggerId: "TL-0512",
        branch: "Jerusalem",
        fridge: "Dairy",
        recordedAt: "2026-09-14T08:30:00",
        tempC: 4.0,
      }),
    ]);

    expect(incidents).toEqual([
      expect.objectContaining({
        kind: "gap",
        loggerId: "TL-0512",
        startedAt: "2026-09-14T06:15:00",
        endedAt: "2026-09-14T08:30:00",
        durationMs: 135 * 60 * 1000,
        peakTempC: null,
        readingCount: 2,
      }),
    ]);
  });

  it("at threshold 7 treats a trailing 7.1 as sustained and ignores a 6.3 peak that recovers", () => {
    const warming = [
      atMinute(0, { tempC: 4.6 }),
      atMinute(15, { tempC: 5.4 }),
      atMinute(30, { tempC: 6.3 }),
      atMinute(45, { tempC: 7.1 }),
    ];
    const trailing = classifyAnomalies(warming, { threshold: 7 });
    expect(trailing).toEqual([
      expect.objectContaining({
        kind: "sustained",
        startedAt: "2026-09-14T06:45:00",
        peakTempC: 7.1,
        threshold: 7,
        durationMs: 0,
      }),
    ]);

    const recovered = classifyAnomalies(
      [
        atMinute(0, { tempC: 4.6 }),
        atMinute(15, { tempC: 5.4 }),
        atMinute(30, { tempC: 6.3 }),
        atMinute(45, { tempC: 4.0 }),
      ],
      { threshold: 7 },
    );
    expect(recovered).toEqual([]);
  });

  it("records Haifa ERR as an error incident, not a 0°C breach", () => {
    const incidents = classifyAnomalies([
      atMinute(0, {
        loggerId: "TL-0231",
        branch: "Haifa",
        fridge: "Dairy",
        tempC: 3.5,
      }),
      atMinute(15, {
        loggerId: "TL-0231",
        branch: "Haifa",
        fridge: "Dairy",
        tempC: 3.9,
      }),
      atMinute(30, {
        loggerId: "TL-0231",
        branch: "Haifa",
        fridge: "Dairy",
        tempC: null,
        isError: true,
      }),
    ]);

    expect(incidents).toEqual([
      expect.objectContaining({
        kind: "error",
        loggerId: "TL-0231",
        startedAt: "2026-09-14T06:30:00",
        endedAt: "2026-09-14T06:30:00",
        durationMs: 0,
        peakTempC: null,
        readingCount: 1,
      }),
    ]);
    expect(
      incidents.every(
        (row) => row.kind !== "spike" && row.kind !== "sustained",
      ),
    ).toBe(true);
  });

  it("keeps a door-open spike and a later ERR as two incidents", () => {
    const incidents = classifyAnomalies([
      atMinute(0, { tempC: 4.1 }),
      atMinute(15, { tempC: 9.4 }),
      atMinute(30, { tempC: 4.3 }),
      atMinute(45, { tempC: null, isError: true }),
    ]);

    expect(incidents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "spike", peakTempC: 9.4 }),
        expect.objectContaining({ kind: "error", peakTempC: null }),
      ]),
    );
    expect(incidents).toHaveLength(2);
  });

  it("treats two consecutive highs then recovery as sustained, not a spike", () => {
    const incidents = classifyAnomalies([
      atMinute(0, { tempC: 4.1 }),
      atMinute(15, { tempC: 6.0 }),
      atMinute(30, { tempC: 6.2 }),
      atMinute(45, { tempC: 4.3 }),
    ]);

    expect(incidents).toEqual([
      expect.objectContaining({
        kind: "sustained",
        startedAt: "2026-09-14T06:15:00",
        endedAt: "2026-09-14T06:30:00",
        peakTempC: 6.2,
        readingCount: 2,
      }),
    ]);
  });

  it("does not flag overnight 21:45 → next 06:00 as a gap", () => {
    expect(
      classifyAnomalies([
        entry({ recordedAt: "2026-12-01T21:45:00", tempC: 3.8 }),
        entry({ recordedAt: "2026-12-02T06:00:00", tempC: 3.7 }),
      ]),
    ).toEqual([]);
  });

  it("still flags a missed morning after overnight (21:45 → 08:30)", () => {
    const incidents = classifyAnomalies([
      entry({ recordedAt: "2026-12-01T21:45:00", tempC: 3.8 }),
      entry({ recordedAt: "2026-12-02T08:30:00", tempC: 3.7 }),
    ]);
    expect(incidents).toEqual([
      expect.objectContaining({
        kind: "gap",
        startedAt: "2026-12-01T21:45:00",
        endedAt: "2026-12-02T08:30:00",
      }),
    ]);
  });

  it("does not flag a 15-minute step as a gap, and does flag 30 minutes", () => {
    expect(
      classifyAnomalies([
        atMinute(0, { tempC: 4.0 }),
        atMinute(15, { tempC: 4.1 }),
      ]),
    ).toEqual([]);

    const thirty = classifyAnomalies([
      atMinute(0, { tempC: 4.0 }),
      atMinute(30, { tempC: 4.1 }),
    ]);
    expect(thirty).toEqual([
      expect.objectContaining({
        kind: "gap",
        durationMs: EXPECTED_INTERVAL_MS * 2,
      }),
    ]);
  });

  it("still classifies a shuffled spike series after sorting", () => {
    const incidents = classifyAnomalies([
      atMinute(30, { tempC: 4.3 }),
      atMinute(0, { tempC: 4.1 }),
      atMinute(15, { tempC: 9.4 }),
    ]);

    expect(incidents).toEqual([
      expect.objectContaining({
        kind: "spike",
        startedAt: "2026-09-14T06:15:00",
        peakTempC: 9.4,
      }),
    ]);
  });
});
