import { describe, expect, it } from "vitest";
import {
  buildCombinedWeekCsv,
  SAMPLE_LAST_WEEK_FROM,
  SAMPLE_LAST_WEEK_TO,
  SAMPLE_START_DATE,
} from "./sample-week.js";

describe("sample-week", () => {
  it("covers three months and a dense last week with mixed incidents", () => {
    const csv = buildCombinedWeekCsv();
    const rows = csv.trim().split("\n").slice(1);
    expect(rows.length).toBeGreaterThan(100_000);
    expect(rows.length).toBeLessThan(200_000);
    expect(csv).toContain(SAMPLE_START_DATE);
    expect(csv).toContain(SAMPLE_LAST_WEEK_FROM);
    expect(csv).toContain(SAMPLE_LAST_WEEK_TO);
    expect(csv).toContain("9.4");
    expect(csv).toContain("ERR");
    expect(csv).toContain("tel aviv,Display 2");
    expect(csv).toContain("01/12/2026 06:00");
    expect(csv).toContain(`${SAMPLE_LAST_WEEK_FROM} 06:15`);
    expect(csv).toContain(`${SAMPLE_START_DATE} 06:15`);
  });
});
