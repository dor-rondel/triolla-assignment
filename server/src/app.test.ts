import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Database } from "better-sqlite3";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { listFridges } from "./db/repositories/readings-repo.js";

const fixturesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "parse/fixtures",
);

function fixturePath(name: string): string {
  return join(fixturesDir, name);
}

describe("HTTP app", () => {
  let db: Database;

  afterEach(() => {
    db?.close();
  });

  function app() {
    db = openDatabase(":memory:");
    return createApp(db);
  }

  it("GET /api/health returns 200 and { ok: true }", async () => {
    const response = await request(app()).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it("previews a mixed batch as combined vs raw", async () => {
    const response = await request(app())
      .post("/api/uploads/preview")
      .attach("files", fixturePath("combined-reordered.csv"))
      .attach("files", fixturePath("raw-logger.csv"));

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.files).toEqual([
      expect.objectContaining({
        filename: "combined-reordered.csv",
        kind: "combined",
      }),
      expect.objectContaining({
        filename: "raw-logger.csv",
        kind: "raw",
      }),
    ]);
  });

  it("ingests a mixed batch when raw files have assignments", async () => {
    const server = app();
    const assignments = JSON.stringify({
      "raw-logger.csv": {
        branch: "Jerusalem",
        loggerId: "TL-0999",
        fridge: "Pastry",
      },
    });

    const response = await request(server)
      .post("/api/uploads")
      .field("assignments", assignments)
      .attach("files", fixturePath("combined-reordered.csv"))
      .attach("files", fixturePath("raw-logger.csv"));

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.inserted).toBeGreaterThan(0);
    expect(listFridges(db)).toEqual(
      expect.arrayContaining([{ branch: "Jerusalem", fridge: "Pastry" }]),
    );
  });

  it("returns 422 and writes nothing when a raw file has no assignment", async () => {
    const server = app();
    const response = await request(server)
      .post("/api/uploads")
      .attach("files", fixturePath("combined-reordered.csv"))
      .attach("files", fixturePath("raw-logger.csv"));

    expect(response.status).toBe(422);
    expect(response.body.error).toMatch(/Raw files need branch/i);
    expect(response.body.details.missingAssignments).toEqual([
      "raw-logger.csv",
    ]);
    expect(listFridges(db)).toEqual([]);
  });

  it("returns 400 when no files are attached", async () => {
    const response = await request(app()).post("/api/uploads");
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/at least one/i);
  });

  it("returns 400 for an unsupported extension", async () => {
    const response = await request(app())
      .post("/api/uploads/preview")
      .attach("files", Buffer.from("{}"), "readings.json");

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/Unsupported file type/i);
  });

  it("skips duplicates on a second ingest", async () => {
    const server = app();
    const csv = readFileSync(fixturePath("combined-reordered.csv"));

    const first = await request(server)
      .post("/api/uploads")
      .attach("files", csv, "combined-reordered.csv");
    const second = await request(server)
      .post("/api/uploads")
      .attach("files", csv, "combined-reordered.csv");

    expect(first.status).toBe(200);
    expect(first.body.inserted).toBeGreaterThan(0);
    expect(second.status).toBe(200);
    expect(second.body.inserted).toBe(0);
    expect(second.body.skippedDuplicates).toBe(first.body.inserted);
  });
});
