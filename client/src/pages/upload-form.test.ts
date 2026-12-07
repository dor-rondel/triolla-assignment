import { describe, expect, it } from "vitest";
import {
  buildWeeklyUpload,
  fileErrorLine,
  slotErrorsFromFileErrors,
  uploadBasename,
  uploadExtension,
} from "./upload-form";

function csvFile(name: string, size = 8): File {
  return new File(["x".repeat(size)], name, { type: "text/csv" });
}

describe("upload-form", () => {
  it("strips path components from a filename", () => {
    expect(uploadBasename("C:\\\\logs\\\\walk-in.csv")).toBe("walk-in.csv");
    expect(uploadBasename("folder/dairy.csv")).toBe("dairy.csv");
    expect(uploadExtension("dairy.CSV")).toBe(".csv");
  });

  it("skips empty fridge slots and builds assignments from filled rows", () => {
    const file = csvFile("walk-in.csv");
    const result = buildWeeklyUpload("Haifa", ["Dairy", "Walk-in"], {
      "Walk-in": { loggerId: "TL-0231", file },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.input.branch).toBe("Haifa");
    expect(result.input.files).toEqual([file]);
    expect(result.input.assignments).toEqual({
      "walk-in.csv": { fridge: "Walk-in", loggerId: "TL-0231" },
    });
  });

  it("requires a bakery, at least one file, and a logger per attached file", () => {
    const noBakery = buildWeeklyUpload("", ["Dairy"], {});
    expect(noBakery.ok).toBe(false);
    if (noBakery.ok) {
      return;
    }
    expect(noBakery.formError).toMatch(/bakery/i);

    const noFiles = buildWeeklyUpload("Haifa", ["Dairy"], {});
    expect(noFiles.ok).toBe(false);
    if (noFiles.ok) {
      return;
    }
    expect(noFiles.formError).toMatch(/at least one/i);

    const missingLogger = buildWeeklyUpload("Haifa", ["Dairy"], {
      Dairy: { loggerId: "", file: csvFile("dairy.csv") },
    });
    expect(missingLogger.ok).toBe(false);
    if (missingLogger.ok) {
      return;
    }
    expect(missingLogger.slotErrors.Dairy?.logger).toMatch(/logger/i);
  });

  it("rejects the same logger on two fridges and a duplicate filename", () => {
    const loggerClash = buildWeeklyUpload("Haifa", ["Dairy", "Walk-in"], {
      Dairy: { loggerId: "TL-0231", file: csvFile("dairy.csv") },
      "Walk-in": { loggerId: "TL-0231", file: csvFile("walk-in.csv") },
    });
    expect(loggerClash.ok).toBe(false);
    if (loggerClash.ok) {
      return;
    }
    expect(loggerClash.slotErrors["Walk-in"]?.logger).toMatch(
      /already chosen/i,
    );

    const nameClash = buildWeeklyUpload("Haifa", ["Dairy", "Walk-in"], {
      Dairy: { loggerId: "TL-0231", file: csvFile("same.csv") },
      "Walk-in": { loggerId: "TL-0233", file: csvFile("same.csv") },
    });
    expect(nameClash.ok).toBe(false);
    if (nameClash.ok) {
      return;
    }
    expect(nameClash.slotErrors["Walk-in"]?.file).toMatch(/filename/i);
  });

  it("rejects an unsupported extension and an oversized file", () => {
    const pdf = new File(["x"], "notes.pdf", { type: "application/pdf" });
    const badType = buildWeeklyUpload("Haifa", ["Dairy"], {
      Dairy: { loggerId: "TL-0231", file: pdf },
    });
    expect(badType.ok).toBe(false);
    if (badType.ok) {
      return;
    }
    expect(badType.slotErrors.Dairy?.file).toMatch(/csv or excel/i);

    const huge = csvFile("dairy.csv", 10 * 1024 * 1024 + 1);
    const badSize = buildWeeklyUpload("Haifa", ["Dairy"], {
      Dairy: { loggerId: "TL-0231", file: huge },
    });
    expect(badSize.ok).toBe(false);
    if (badSize.ok) {
      return;
    }
    expect(badSize.slotErrors.Dairy?.file).toMatch(/10mb/i);
  });

  it("names the logger on file errors and pins them to fridge slots", () => {
    expect(
      fileErrorLine({
        filename: "dairy.csv",
        reason: "Missing required Time or Temp column",
        loggerId: "TL-0231",
        fridge: "Dairy",
      }),
    ).toBe("Logger TL-0231 (Dairy): Missing required Time or Temp column");

    expect(
      slotErrorsFromFileErrors([
        {
          filename: "dairy.csv",
          reason: "Missing required Time or Temp column",
          loggerId: "TL-0231",
          fridge: "Dairy",
        },
        {
          filename: "walk-in.csv",
          reason: "Missing required Time or Temp column",
          loggerId: "TL-0233",
          fridge: "Walk-in",
        },
      ]),
    ).toEqual({
      Dairy: { file: "Missing required Time or Temp column" },
      "Walk-in": { file: "Missing required Time or Temp column" },
    });
  });
});
