import { describe, expect, it } from "vitest";
import { buildCombinedWeekCsv } from "./sample-week.js";

describe("sample-week", () => {
  it("builds about three thousand combined rows", () => {
    const csv = buildCombinedWeekCsv();
    const rows = csv.trim().split("\n").slice(1);
    expect(rows.length).toBeGreaterThan(2900);
    expect(rows.length).toBeLessThan(3200);
    expect(csv.startsWith("Logger,Branch,Fridge,Time,Temp")).toBe(true);
  });
});
