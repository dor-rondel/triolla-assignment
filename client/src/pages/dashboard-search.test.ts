import { describe, expect, it } from "vitest";
import { DEFAULT_LIST_FROM, DEFAULT_LIST_TO } from "../lib/constants";
import {
  fridgeDetailPath,
  hasAdditiveListFilter,
  parseDashboardSearch,
  patchDashboardSearch,
} from "./dashboard-search";

const defaultWindow = {
  from: DEFAULT_LIST_FROM,
  to: DEFAULT_LIST_TO,
};

describe("dashboard search params", () => {
  it("omits default threshold and page, fills the seed last week", () => {
    expect(parseDashboardSearch(new URLSearchParams())).toEqual(defaultWindow);
    expect(
      parseDashboardSearch(new URLSearchParams("threshold=5&page=1")),
    ).toEqual(defaultWindow);
    expect(parseDashboardSearch(new URLSearchParams("threshold=0"))).toEqual({
      ...defaultWindow,
      threshold: 0,
    });
  });

  it("parses additive branch and incidentType", () => {
    expect(
      parseDashboardSearch(
        new URLSearchParams("branch=Haifa&incidentType=gap&page=2"),
      ),
    ).toEqual({
      ...defaultWindow,
      branch: "Haifa",
      incidentType: "gap",
      page: 2,
    });
  });

  it("Healthy uses status=ok without incidentType", () => {
    expect(parseDashboardSearch(new URLSearchParams("status=ok"))).toEqual({
      ...defaultWindow,
      status: "ok",
    });
  });

  it("resets page when a filter changes", () => {
    const next = patchDashboardSearch(
      new URLSearchParams("page=3&branch=Haifa"),
      { incidentType: "spike" },
    );
    expect(next.get("page")).toBeNull();
    expect(next.get("incidentType")).toBe("spike");
    expect(next.get("branch")).toBe("Haifa");
    expect(next.get("status")).toBeNull();
  });

  it("clears incident filters for All", () => {
    const next = patchDashboardSearch(
      new URLSearchParams("incidentType=gap&status=ok&page=2"),
      { clearIncident: true },
    );
    expect(next.get("incidentType")).toBeNull();
    expect(next.get("status")).toBeNull();
    expect(next.get("page")).toBeNull();
  });

  it("encodes the fridge key and omits default threshold", () => {
    expect(fridgeDetailPath("Tel Aviv::Walk-in")).toBe(
      "/fridges/Tel%20Aviv%3A%3AWalk-in",
    );
    expect(fridgeDetailPath("Tel Aviv::Walk-in", { threshold: 7 })).toBe(
      "/fridges/Tel%20Aviv%3A%3AWalk-in?threshold=7",
    );
    expect(
      fridgeDetailPath("Tel Aviv::Walk-in", {
        from: "2026-09-14",
        to: "2026-09-17",
      }),
    ).toBe("/fridges/Tel%20Aviv%3A%3AWalk-in?from=2026-09-14&to=2026-09-17");
  });

  it("hasAdditiveListFilter treats a non-default threshold as a filter", () => {
    expect(hasAdditiveListFilter({ threshold: 7, page: 2 })).toBe(true);
    expect(hasAdditiveListFilter(defaultWindow)).toBe(false);
    expect(hasAdditiveListFilter({ branch: "Haifa" })).toBe(true);
    expect(hasAdditiveListFilter({ from: "2026-09-14" })).toBe(true);
  });

  it("writes from and to and resets page", () => {
    const next = patchDashboardSearch(new URLSearchParams("page=2"), {
      from: "2026-09-14",
      to: "2026-09-17",
    });
    expect(next.get("from")).toBe("2026-09-14");
    expect(next.get("to")).toBe("2026-09-17");
    expect(next.get("page")).toBeNull();
  });
});
