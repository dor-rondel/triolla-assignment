import { describe, expect, it } from "vitest";
import { fridgeKey, parseFridgeKey } from "./fridge-key.js";

describe("fridgeKey", () => {
  it("groups by normalized branch + fridge, not logger id", () => {
    expect(fridgeKey("Tel Aviv", "Walk-in")).toBe("Tel Aviv::Walk-in");
    expect(fridgeKey("Tel Aviv", "Display 2")).not.toBe(
      fridgeKey("Tel Aviv", "Walk-in"),
    );
  });

  it("parses a two-part key and rejects extra separators", () => {
    expect(parseFridgeKey("Tel Aviv::Walk-in")).toEqual({
      branch: "Tel Aviv",
      fridge: "Walk-in",
    });
    expect(parseFridgeKey("Tel Aviv::Display::2")).toBeUndefined();
    expect(parseFridgeKey("::Walk-in")).toBeUndefined();
  });
});
