import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchCatalogBranch,
  fetchFridge,
  fetchFridges,
  uploadWeekly,
} from "./endpoints";
import { ApiError, unwrap } from "./http";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("endpoint requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("omits unset fridge filters", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ fridges: [], total: 0, page: 1, limit: 12 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const signal = new AbortController().signal;

    await fetchFridges({ threshold: 7, status: "ok" }, signal);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/fridges?threshold=7&status=ok",
      expect.objectContaining({ method: "GET", signal }),
    );
  });

  it("calls the list with no query string when filters are empty", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ fridges: [], total: 0, page: 1, limit: 12 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchFridges({ branch: "" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/fridges",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("sends incidentType and page when set", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ fridges: [], total: 4, page: 2, limit: 12 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchFridges({ incidentType: "gap", page: 2 });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/fridges?incidentType=gap&page=2",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("encodes the catalog branch name in the path", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        name: "Tel Aviv",
        fridgeNames: ["Walk-in"],
        loggerIds: ["TL-0417"],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchCatalogBranch("Tel Aviv");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/catalog/branches/Tel%20Aviv",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("encodes the fridge key in the path", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        fridgeKey: "Tel Aviv::Walk-in",
        branch: "Tel Aviv",
        fridge: "Walk-in",
        status: "ok",
        readings: [],
        incidents: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchFridge("Tel Aviv::Walk-in", { from: "2024-01-01T00:00:00" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/fridges/Tel%20Aviv%3A%3AWalk-in/readings?from=2024-01-01T00%3A00%3A00",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("posts weekly files as multipart branch, assignments, and files", async () => {
    const fetchMock = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async () =>
      jsonResponse(
        {
          error: "Missing assignments",
          details: {
            missingAssignments: ["dairy.csv"],
            filename: "dairy.csv",
          },
        },
        422,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["1"], "dairy.csv", { type: "text/csv" });

    const result = await uploadWeekly({
      branch: "Haifa",
      assignments: { "dairy.csv": { fridge: "Dairy", loggerId: "TL-0231" } },
      files: [file],
    });

    const body = fetchMock.mock.calls[0]?.[1]?.body;
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get("branch")).toBe("Haifa");
    expect(form.get("assignments")).toBe(
      JSON.stringify({ "dairy.csv": { fridge: "Dairy", loggerId: "TL-0231" } }),
    );
    expect(form.get("files")).toBeInstanceOf(File);
    expect((form.get("files") as File).name).toBe("dairy.csv");

    expect(result.ok).toBe(false);
    expect(() => unwrap(result)).toThrow(ApiError);
    try {
      unwrap(result);
    } catch (error: unknown) {
      expect(error).toMatchObject({
        status: 422,
        details: {
          missingAssignments: ["dairy.csv"],
          filename: "dairy.csv",
        },
      });
    }
  });
});
