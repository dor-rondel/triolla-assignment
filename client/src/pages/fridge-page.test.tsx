import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { FridgeDetail } from "../types/fridge-detail";

vi.mock("../components/temperature-chart", () => ({
  TemperatureChart: () => null,
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const walkInDetail: FridgeDetail = {
  fridgeKey: "Tel Aviv::Walk-in",
  branch: "Tel Aviv",
  fridge: "Walk-in",
  status: "info",
  readings: [
    {
      loggerId: "TL-0417",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      recordedAt: "2026-12-01T06:00:00",
      tempC: 4.1,
      isError: false,
      sourceFile: "seed.csv",
    },
    {
      loggerId: "TL-0417",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      recordedAt: "2026-12-01T06:15:00",
      tempC: 9.4,
      isError: false,
      sourceFile: "seed.csv",
    },
    {
      loggerId: "TL-0417",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      recordedAt: "2026-12-01T06:30:00",
      tempC: null,
      isError: true,
      sourceFile: "seed.csv",
    },
  ],
  incidents: [
    {
      kind: "spike",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      loggerId: "TL-0417",
      startedAt: "2026-12-01T06:15:00",
      endedAt: "2026-12-01T06:15:00",
      durationMs: 0,
      peakTempC: 9.4,
      readingCount: 1,
      threshold: 5,
    },
    {
      kind: "error",
      branch: "Tel Aviv",
      fridge: "Walk-in",
      loggerId: "TL-0417",
      startedAt: "2026-12-01T06:30:00",
      endedAt: "2026-12-01T06:30:00",
      durationMs: 0,
      peakTempC: null,
      readingCount: 1,
      threshold: 5,
    },
  ],
};

function mockApi(options?: {
  detail?: FridgeDetail;
  status?: number;
  error?: string;
}): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/readings")) {
      if (options?.status !== undefined && options.status >= 400) {
        return jsonResponse(
          { error: options.error ?? "Request failed" },
          options.status,
        );
      }
      return jsonResponse(options?.detail ?? walkInDetail);
    }
    return jsonResponse({ error: "not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("FridgePage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("renders metrics, ERR latest, and incident cards for the window", async () => {
    mockApi();
    window.history.replaceState({}, "", "/fridges/Tel%20Aviv%3A%3AWalk-in");
    render(<App />);

    expect(
      (await screen.findAllByRole("heading", { name: "Walk-in" })).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Tel Aviv")).toBeInTheDocument();
    expect(screen.getAllByText("Peak").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9.4°C").length).toBeGreaterThan(0);
    expect(screen.getByText("Latest")).toBeInTheDocument();
    expect(screen.getAllByText("ERR").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Door-open").length).toBeGreaterThan(0);
    expect(screen.getByText("Sensor ERR")).toBeInTheDocument();
    expect(screen.getByText("2 in this window")).toBeInTheDocument();
  });

  it("requests the default week and updates from a week chip", async () => {
    const fetchMock = mockApi();
    window.history.replaceState({}, "", "/fridges/Tel%20Aviv%3A%3AWalk-in");
    render(<App />);
    await screen.findAllByRole("heading", { name: "Walk-in" });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges/Tel%20Aviv%3A%3AWalk-in/readings?from=2026-12-01&to=2026-12-07",
        expect.anything(),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "1–3 Oct (move)" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges/Tel%20Aviv%3A%3AWalk-in/readings?from=2026-10-01&to=2026-10-03",
        expect.anything(),
      );
    });
    expect(window.location.search).toBe("?from=2026-10-01&to=2026-10-03");
  });

  it("shows fridge not found on 404", async () => {
    mockApi({ status: 404, error: "Fridge not found" });
    window.history.replaceState({}, "", "/fridges/Nowhere%3A%3AWalk-in");
    render(<App />);
    expect(await screen.findByText(/fridge not found/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to fridges/i }),
    ).toHaveAttribute("href", "/");
  });

  it("shows a banner and retry when the detail fails", async () => {
    mockApi({ status: 500, error: "Database unavailable" });
    window.history.replaceState({}, "", "/fridges/Tel%20Aviv%3A%3AWalk-in");
    render(<App />);
    expect(await screen.findByText("Database unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});
