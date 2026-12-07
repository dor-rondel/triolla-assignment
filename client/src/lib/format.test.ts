import { describe, expect, it } from "vitest";
import {
  formatDurationMs,
  formatPeakAndLatest,
  formatRecordedAt,
  formatTempC,
} from "./format";

describe("formatTempC", () => {
  it("never prints 0°C for a missing sample", () => {
    expect(formatTempC(null)).toBe("ERR");
    expect(formatTempC(5.4)).toBe("5.4°C");
  });
});

describe("formatPeakAndLatest", () => {
  it("shows peak when latest has cooled off", () => {
    expect(formatPeakAndLatest(9.4, 4.3)).toBe("Peak 9.4°C · now 4.3°C");
    expect(formatPeakAndLatest(4.1, 4.1)).toBe("Peak 4.1°C");
  });
});

describe("formatRecordedAt", () => {
  it("drops the T separator", () => {
    expect(formatRecordedAt("2026-09-14T06:15:00")).toBe("2026-09-14 06:15:00");
    expect(formatRecordedAt(null)).toBe("—");
  });
});

describe("formatDurationMs", () => {
  it("labels a zero span as one sample", () => {
    expect(formatDurationMs(0)).toBe("one sample");
    expect(formatDurationMs(45 * 60_000)).toBe("45m");
    expect(formatDurationMs(2 * 60 * 60_000 + 15 * 60_000)).toBe("2h 15m");
  });
});
