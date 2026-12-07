import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { FridgeSummary } from "../types/fridge";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const walkIn: FridgeSummary = {
  fridgeKey: "Tel Aviv::Walk-in",
  branch: "Tel Aviv",
  fridge: "Walk-in",
  status: "info",
  latestTempC: 4.3,
  peakTempC: 9.4,
  latestRecordedAt: "2026-09-14T06:30:00",
  readingCount: 3,
  sustainedCount: 0,
  gapCount: 0,
  errorCount: 0,
  spikeCount: 1,
};

function mockApi(options?: {
  fridges?: FridgeSummary[];
  total?: number;
  page?: number;
  listStatus?: number;
  listError?: string;
}): ReturnType<typeof vi.fn> {
  const fridges = options?.fridges ?? [walkIn];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("/api/catalog")) {
      return jsonResponse({
        branches: [
          { name: "Tel Aviv", fridges: [] },
          { name: "Haifa", fridges: [] },
        ],
      });
    }
    if (url.startsWith("/api/fridges")) {
      if (options?.listStatus !== undefined && options.listStatus >= 400) {
        return jsonResponse(
          { error: options.listError ?? "Server error" },
          options.listStatus,
        );
      }
      return jsonResponse({
        fridges,
        total: options?.total ?? fridges.length,
        page: options?.page ?? 1,
        limit: 12,
      });
    }
    return jsonResponse({ error: "not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("DashboardPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("renders tinted fridge cards from the list API", async () => {
    mockApi();
    render(<App />);
    expect((await screen.findAllByText("Walk-in")).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Peak 9\.4°C · now 4\.3°C/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Door-open 1").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sustained 1")).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /walk-in/i })[0],
    ).toHaveAttribute("href", "/fridges/Tel%20Aviv%3A%3AWalk-in");
  });

  it("ANDs branch and incidentType in the list request and resets page", async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findAllByText("Walk-in");

    within(screen.getByRole("toolbar", { name: "Branch" }))
      .getByRole("button", { name: "Haifa" })
      .click();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges?branch=Haifa&from=2026-12-01&to=2026-12-07",
        expect.anything(),
      );
    });

    within(screen.getByRole("toolbar", { name: "Incident" }))
      .getByRole("button", { name: "Gaps" })
      .click();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges?branch=Haifa&incidentType=gap&from=2026-12-01&to=2026-12-07",
        expect.anything(),
      );
    });
    expect(window.location.search).toBe("?branch=Haifa&incidentType=gap");
  });

  it("sends from and to on the list request", async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findAllByText("Walk-in");

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-09-14" },
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges?from=2026-09-14&to=2026-12-07",
        expect.anything(),
      );
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-09-17" },
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges?from=2026-09-14&to=2026-09-17",
        expect.anything(),
      );
    });
  });

  it("sets a min went-above threshold from the dropdown", async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findAllByText("Walk-in");

    const select = screen.getByLabelText("Too warm above");
    expect(select).toHaveDisplayValue(/5\.0°C \(default\)/);
    fireEvent.change(select, { target: { value: "0" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges?threshold=0&from=2026-12-01&to=2026-12-07",
        expect.anything(),
      );
    });
    fireEvent.change(select, { target: { value: "7" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/fridges?threshold=7&from=2026-12-01&to=2026-12-07",
        expect.anything(),
      );
    });
  });

  it("shows a filtered empty state", async () => {
    mockApi({ fridges: [], total: 0 });
    window.history.replaceState({}, "", "/?incidentType=error");
    render(<App />);
    expect(
      await screen.findByText("No fridges match these filters."),
    ).toBeInTheDocument();
  });

  it("shows seed or upload when the database is empty", async () => {
    mockApi({ fridges: [], total: 0 });
    render(<App />);
    const empty = await screen.findByText(/no readings yet/i);
    expect(within(empty).getByRole("link")).toHaveAttribute("href", "/upload");
  });

  it("shows a banner and retry when the list fails", async () => {
    mockApi({ listStatus: 500, listError: "Database unavailable" });
    render(<App />);
    expect(await screen.findByText("Database unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});
