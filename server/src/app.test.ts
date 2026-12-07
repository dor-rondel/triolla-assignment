import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Database } from "better-sqlite3";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";
import { listFridges } from "./db/repositories/readings-repo.js";
import { ingestHistorical } from "./services/ingest-service.js";
import { BRANCH_CATALOG } from "./util/branch-catalog.js";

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

  it("GET /api/catalog returns the committed bakery map", async () => {
    const response = await request(app()).get("/api/catalog");
    expect(response.status).toBe(200);
    expect(response.body.branches).toHaveLength(12);
    expect(response.body.branches).toEqual(BRANCH_CATALOG);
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

  it("GET /api/catalog/branches/:name returns fridge names and logger ids", async () => {
    const haifa = await request(app()).get("/api/catalog/branches/Haifa");
    expect(haifa.status).toBe(200);
    expect(haifa.body).toEqual({
      name: "Haifa",
      fridgeNames: ["Dairy", "Walk-in"],
      loggerIds: ["TL-0231", "TL-0232", "TL-0233"],
    });

    const missing = await request(app()).get("/api/catalog/branches/Mars");
    expect(missing.status).toBe(404);

    const encoded = await request(app()).get(
      "/api/catalog/branches/Tel%20Aviv",
    );
    expect(encoded.status).toBe(200);
    expect(encoded.body.name).toBe("Tel Aviv");
    expect(encoded.body.fridgeNames).toEqual(["Walk-in", "Display 2"]);
    expect(encoded.body.loggerIds).toEqual(["TL-0417", "TL-0418"]);
  });

  it("weekly ingest stamps a catalog logger and rejects another bakery's logger", async () => {
    const server = app();
    const ok = await request(server)
      .post("/api/uploads/weekly")
      .field("branch", "Jerusalem")
      .field(
        "assignments",
        JSON.stringify({
          "raw-logger.csv": { fridge: "Dairy", loggerId: "TL-0512" },
        }),
      )
      .attach("files", fixturePath("raw-logger.csv"));

    expect(ok.status).toBe(200);
    expect(ok.body.inserted).toBe(2);
    expect(listFridges(db)).toEqual([{ branch: "Jerusalem", fridge: "Dairy" }]);

    const moved = await request(server)
      .post("/api/uploads/weekly")
      .field("branch", "Haifa")
      .field(
        "assignments",
        JSON.stringify({
          "raw-logger.csv": { fridge: "Walk-in", loggerId: "TL-0231" },
        }),
      )
      .attach("files", fixturePath("raw-logger.csv"));

    expect(moved.status).toBe(200);

    const bad = await request(server)
      .post("/api/uploads/weekly")
      .field("branch", "Haifa")
      .field(
        "assignments",
        JSON.stringify({
          "raw-logger.csv": { fridge: "Walk-in", loggerId: "TL-0417" },
        }),
      )
      .attach("files", fixturePath("raw-logger.csv"));

    expect(bad.status).toBe(422);
    expect(bad.body.error).toMatch(/not a Haifa logger/i);
  });

  it("weekly parse errors name the assigned logger in details", async () => {
    const response = await request(app())
      .post("/api/uploads/weekly")
      .field("branch", "Haifa")
      .field(
        "assignments",
        JSON.stringify({
          "garbage.csv": { fridge: "Dairy", loggerId: "TL-0231" },
        }),
      )
      .attach("files", fixturePath("garbage.csv"));

    expect(response.status).toBe(422);
    expect(response.body.error).toBe(
      "Logger TL-0231: Missing required Time or Temp column",
    );
    expect(response.body.details.fileErrors).toEqual([
      {
        filename: "garbage.csv",
        reason: "Missing required Time or Temp column",
        loggerId: "TL-0231",
        fridge: "Dairy",
      },
    ]);
  });

  it("rejects weekly assignments that fail validation", async () => {
    const response = await request(app())
      .post("/api/uploads/weekly")
      .field("branch", "Haifa<script>")
      .field(
        "assignments",
        JSON.stringify({
          "raw-logger.csv": { fridge: "Dairy", loggerId: "TL-0231" },
        }),
      )
      .attach("files", fixturePath("raw-logger.csv"));

    expect(response.status).toBe(400);
    expect(listFridges(db)).toEqual([]);
  });

  it("returns 400 when no files are attached", async () => {
    const response = await request(app())
      .post("/api/uploads/weekly")
      .field("branch", "Haifa")
      .field(
        "assignments",
        JSON.stringify({
          "raw-logger.csv": { fridge: "Dairy", loggerId: "TL-0231" },
        }),
      );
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

  it("lists fridges, readings, and incidents then resets", async () => {
    const server = app();
    ingestHistorical(db, [
      {
        buffer: readFileSync(fixturePath("combined-reordered.csv")),
        originalFilename: "combined-reordered.csv",
      },
    ]);

    const list = await request(server).get("/api/fridges?threshold=5");
    expect(list.status).toBe(200);
    expect(list.body.fridges.length).toBeGreaterThan(0);
    expect(list.body.total).toBe(list.body.fridges.length);
    expect(list.body.page).toBe(1);
    expect(list.body.limit).toBe(12);

    const paged = await request(server).get(
      "/api/fridges?threshold=5&page=1&limit=1",
    );
    expect(paged.status).toBe(200);
    expect(paged.body.fridges).toHaveLength(1);
    expect(paged.body.total).toBeGreaterThanOrEqual(1);
    expect(paged.body.page).toBe(1);
    expect(paged.body.limit).toBe(1);

    const key = encodeURIComponent("Tel Aviv::Walk-in");
    const detail = await request(server).get(
      `/api/fridges/${key}/readings?threshold=5`,
    );
    expect(detail.status).toBe(200);
    expect(detail.body.readings.length).toBeGreaterThan(0);

    const incidents = await request(server).get(
      "/api/incidents?incidentType=spike",
    );
    expect(incidents.status).toBe(200);

    const badQuery = await request(server).get("/api/fridges?threshold=-1");
    expect(badQuery.status).toBe(400);
    expect((await request(server).get("/api/fridges?page=0")).status).toBe(400);
    expect((await request(server).get("/api/fridges?limit=51")).status).toBe(
      400,
    );
    expect(
      (await request(server).get("/api/fridges?incidentType=nope")).status,
    ).toBe(400);

    const reset = await request(server).post("/api/demo/reset");
    expect(reset.status).toBe(204);
    expect(listFridges(db)).toEqual([]);
  });

  it("skips duplicates on a second weekly ingest", async () => {
    const server = app();
    const csv = readFileSync(fixturePath("raw-logger.csv"));
    const assignments = JSON.stringify({
      "raw-logger.csv": { fridge: "Dairy", loggerId: "TL-0512" },
    });

    const first = await request(server)
      .post("/api/uploads/weekly")
      .field("branch", "Jerusalem")
      .field("assignments", assignments)
      .attach("files", csv, "raw-logger.csv");
    const second = await request(server)
      .post("/api/uploads/weekly")
      .field("branch", "Jerusalem")
      .field("assignments", assignments)
      .attach("files", csv, "raw-logger.csv");

    expect(first.status).toBe(200);
    expect(first.body.inserted).toBeGreaterThan(0);
    expect(second.status).toBe(200);
    expect(second.body.inserted).toBe(0);
    expect(second.body.skippedDuplicates).toBe(first.body.inserted);
  });
});
