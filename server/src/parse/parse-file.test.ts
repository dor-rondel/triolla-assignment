import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fridgeKey } from "../util/fridge-key.js";
import { normalizeEntries } from "../util/normalize.js";
import { parseFile } from "./parse-file.js";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function loadFixture(name: string): Buffer {
  return readFileSync(join(fixturesDir, name));
}

describe("parseFile", () => {
  it("reads a combined CSV with reordered columns and normalizes NOTES rows", () => {
    const parsed = parseFile(
      loadFixture("combined-reordered.csv"),
      "combined-reordered.csv",
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "combined") {
      throw new Error("expected combined parse");
    }
    expect(parsed.skipped).toEqual([]);

    const { entries, rejected } = normalizeEntries(parsed.rows);
    expect(rejected).toEqual([]);

    const jerusalem = entries.find((row) => row.loggerId === "TL-0512");
    expect(jerusalem).toMatchObject({
      branch: "Jerusalem",
      fridge: "Dairy",
      recordedAt: "2026-09-14T06:00:00",
      tempC: 3.8,
      isError: false,
    });

    const haifaOk = entries.find(
      (row) =>
        row.loggerId === "TL-0231" && row.recordedAt === "2026-09-14T06:00:00",
    );
    expect(haifaOk?.tempC).toBe(3.5);

    const haifaErr = entries.find(
      (row) =>
        row.loggerId === "TL-0231" && row.recordedAt === "2026-09-14T06:30:00",
    );
    expect(haifaErr).toMatchObject({ tempC: null, isError: true });

    const spike = entries.find(
      (row) =>
        row.loggerId === "TL-0417" && row.recordedAt === "2026-09-14T06:15:00",
    );
    expect(spike?.tempC).toBe(9.4);

    const walkIn = entries.find(
      (row) => row.loggerId === "TL-0417" && row.fridge === "Walk-in",
    );
    const display = entries.find(
      (row) => row.loggerId === "TL-0417" && row.fridge === "Display 2",
    );
    expect(walkIn).toBeDefined();
    expect(display).toMatchObject({
      branch: "Tel Aviv",
      recordedAt: "2026-09-17T06:00:00",
      tempC: 3.7,
    });
    expect(fridgeKey(walkIn!.branch, walkIn!.fridge)).not.toBe(
      fridgeKey(display!.branch, display!.fridge),
    );
  });

  it("reads the same combined rows from XLSX as from CSV after normalize", () => {
    const fromCsv = parseFile(
      loadFixture("combined-reordered.csv"),
      "week.csv",
    );
    const fromXlsx = parseFile(
      loadFixture("combined-reordered.xlsx"),
      "week.xlsx",
    );

    expect(fromCsv.ok && fromCsv.kind === "combined").toBe(true);
    expect(fromXlsx.ok && fromXlsx.kind === "combined").toBe(true);
    if (
      !fromCsv.ok ||
      fromCsv.kind !== "combined" ||
      !fromXlsx.ok ||
      fromXlsx.kind !== "combined"
    ) {
      return;
    }

    expect(normalizeEntries(fromXlsx.rows).entries).toEqual(
      normalizeEntries(fromCsv.rows).entries,
    );
  });

  it("treats a Time/Temp-only file as raw and does not guess branch", () => {
    const parsed = parseFile(loadFixture("raw-logger.csv"), "TL-0512.csv");

    expect(parsed).toMatchObject({
      ok: true,
      kind: "raw",
      skipped: [],
    });
    if (!parsed.ok || parsed.kind !== "raw") {
      return;
    }
    expect(parsed.rows).toEqual([
      { recordedAt: "2026-09-14 06:00", temperature: "3.8" },
      { recordedAt: "2026-09-14 06:15", temperature: "3.9" },
    ]);
    expect(parsed.rows[0]).not.toHaveProperty("branch");
    expect(parsed.rows[0]).not.toHaveProperty("loggerId");
  });

  it("rejects a file with no time column", () => {
    const parsed = parseFile(loadFixture("garbage.csv"), "garbage.csv");
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.reason).toMatch(/Time or Temp/i);
  });

  it("rejects a file that has only some identity columns", () => {
    const parsed = parseFile(
      loadFixture("partial-identity.csv"),
      "partial.csv",
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.reason).toMatch(/Partial identity/i);
  });

  it("skips a combined data row with a missing time and still normalizes siblings", () => {
    const parsed = parseFile(loadFixture("skip-row.csv"), "skip-row.csv");

    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "combined") {
      throw new Error("expected combined parse");
    }
    expect(parsed.skipped).toHaveLength(1);
    expect(parsed.skipped[0]).toMatchObject({ index: 1 });
    expect(parsed.rows).toHaveLength(2);

    const { entries, rejected } = normalizeEntries(parsed.rows);
    expect(rejected).toEqual([]);
    expect(entries.map((row) => row.recordedAt)).toEqual([
      "2026-09-14T06:00:00",
      "2026-09-14T06:15:00",
    ]);
    expect(entries.map((row) => row.tempC)).toEqual([3.8, 3.9]);
  });

  it("rejects an unsupported extension", () => {
    const parsed = parseFile(Buffer.from("[]"), "readings.json");
    expect(parsed).toEqual({
      ok: false,
      reason: "Unsupported file type: .json",
    });
  });
});
