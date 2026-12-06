import { describe, expect, it } from "vitest";
import { fridgeKey } from "./fridge-key.js";

describe("fridgeKey", () => {
  it("groups by normalized branch + fridge, not logger id", () => {
    expect(fridgeKey("Tel Aviv", "Walk-in")).toBe("Tel Aviv::Walk-in");
    expect(fridgeKey("Tel Aviv", "Display 2")).not.toBe(
      fridgeKey("Tel Aviv", "Walk-in"),
    );
  });
});
