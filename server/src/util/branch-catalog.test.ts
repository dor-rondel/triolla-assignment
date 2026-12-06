import { describe, expect, it } from "vitest";
import {
  BRANCH_CATALOG,
  findCatalogBranch,
  isCatalogAssignment,
} from "./branch-catalog.js";

describe("branch-catalog", () => {
  it("lists twelve city bakeries", () => {
    expect(BRANCH_CATALOG).toHaveLength(12);
  });

  it("matches NOTES hardware under the right fridge", () => {
    expect(isCatalogAssignment("haifa", "dairy", "tl-0231")).toBe(true);
    expect(isCatalogAssignment("Haifa", "Dairy", "TL-0232")).toBe(true);
    expect(isCatalogAssignment("Tel Aviv", "Walk-in", "TL-0417")).toBe(true);
    expect(isCatalogAssignment("Jerusalem", "Dairy", "TL-0512")).toBe(true);
    expect(isCatalogAssignment("rishon lezion", "cream cakes", "TL-0388")).toBe(
      true,
    );
  });

  it("does not infer fridge from logger id", () => {
    expect(isCatalogAssignment("Haifa", "Walk-in", "TL-0231")).toBe(false);
    expect(isCatalogAssignment("Tel Aviv", "Display 2", "TL-0417")).toBe(false);
    expect(findCatalogBranch("Mars")).toBeUndefined();
  });
});
