import { describe, expect, it } from "vitest";
import { DEFAULT_LIST_FROM, DEFAULT_LIST_TO } from "../lib/constants";
import {
  isWeekChipActive,
  parseFridgeSearch,
  patchFridgeSearch,
  WEEK_CHIPS,
} from "./fridge-search";

describe("fridge search params", () => {
  it("fills the seed last week and omits default threshold", () => {
    expect(parseFridgeSearch(new URLSearchParams())).toEqual({
      from: DEFAULT_LIST_FROM,
      to: DEFAULT_LIST_TO,
    });
    expect(parseFridgeSearch(new URLSearchParams("threshold=7"))).toEqual({
      threshold: 7,
      from: DEFAULT_LIST_FROM,
      to: DEFAULT_LIST_TO,
    });
  });

  it("writes a custom window and drops default dates", () => {
    const next = patchFridgeSearch(new URLSearchParams("threshold=7"), {
      from: "2026-09-14",
      to: "2026-09-17",
    });
    expect(next.get("from")).toBe("2026-09-14");
    expect(next.get("to")).toBe("2026-09-17");
    expect(next.get("threshold")).toBe("7");

    const back = patchFridgeSearch(next, {
      from: DEFAULT_LIST_FROM,
      to: DEFAULT_LIST_TO,
    });
    expect(back.get("from")).toBeNull();
    expect(back.get("to")).toBeNull();
  });

  it("marks the review-week chip by default", () => {
    const review = WEEK_CHIPS.find((chip) => chip.id === "review-week");
    expect(review).toBeDefined();
    expect(
      isWeekChipActive(review!, {
        from: DEFAULT_LIST_FROM,
        to: DEFAULT_LIST_TO,
      }),
    ).toBe(true);
  });
});
