import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockUploadApi(options?: {
  catalogStatus?: number;
  branchStatus?: number;
  weeklyStatus?: number;
  weeklyBody?: unknown;
}): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/catalog") {
        if (
          options?.catalogStatus !== undefined &&
          options.catalogStatus >= 400
        ) {
          return jsonResponse({ error: "Catalog down" }, options.catalogStatus);
        }
        return jsonResponse({
          branches: [
            {
              name: "Haifa",
              fridges: [{ name: "Dairy", loggerIds: ["TL-0231"] }],
            },
            {
              name: "Tel Aviv",
              fridges: [{ name: "Walk-in", loggerIds: ["TL-0417"] }],
            },
          ],
        });
      }
      if (url.startsWith("/api/catalog/branches/")) {
        if (
          options?.branchStatus !== undefined &&
          options.branchStatus >= 400
        ) {
          return jsonResponse(
            { error: "Branch lookup failed" },
            options.branchStatus,
          );
        }
        if (url.includes("Haifa")) {
          return jsonResponse({
            name: "Haifa",
            fridgeNames: ["Dairy", "Walk-in"],
            loggerIds: ["TL-0231", "TL-0232", "TL-0233"],
          });
        }
        return jsonResponse({ error: "Branch not found" }, 404);
      }
      if (url === "/api/uploads/weekly") {
        if (
          options?.weeklyStatus !== undefined &&
          options.weeklyStatus >= 400
        ) {
          return jsonResponse(
            options.weeklyBody ?? {
              error:
                "Raw files need fridge and logger before they can be stored",
              details: { missingAssignments: ["dairy.csv"] },
            },
            options.weeklyStatus,
          );
        }
        expect(init?.method).toBe("POST");
        return jsonResponse({
          ok: true,
          inserted: 4,
          skippedDuplicates: 1,
          files: [],
        });
      }
      return jsonResponse({ error: "not found" }, 404);
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("UploadPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("loads bakeries on the upload page and fetches branch options after a city is chosen", async () => {
    const fetchMock = mockUploadApi();
    window.history.replaceState({}, "", "/upload");
    render(<App />);

    const bakery = await screen.findByLabelText("Bakery");
    expect(
      within(bakery).getByRole("option", { name: "Haifa" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Dairy" }),
    ).not.toBeInTheDocument();

    fireEvent.change(bakery, { target: { value: "Haifa" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/catalog/branches/Haifa",
        expect.objectContaining({ method: "GET" }),
      );
    });
    expect(await screen.findByText("Dairy")).toBeInTheDocument();
    expect(screen.getByText("Walk-in")).toBeInTheDocument();
    const loggerSelect = screen.getByLabelText("Logger", {
      selector: "#logger-Dairy",
    });
    expect(
      within(loggerSelect).getByRole("option", { name: "TL-0233" }),
    ).toBeInTheDocument();
  });

  it("shows a catalog error with retry", async () => {
    mockUploadApi({ catalogStatus: 500 });
    window.history.replaceState({}, "", "/upload");
    render(<App />);
    expect(await screen.findByText(/catalog down/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("blocks submit until a file and logger are chosen, then posts weekly multipart", async () => {
    const fetchMock = mockUploadApi();
    window.history.replaceState({}, "", "/upload");
    render(<App />);

    fireEvent.change(await screen.findByLabelText("Bakery"), {
      target: { value: "Haifa" },
    });
    await screen.findByText("Dairy");

    fireEvent.click(screen.getByRole("button", { name: /upload week/i }));
    expect(
      await screen.findByText(/at least one logger file/i),
    ).toBeInTheDocument();

    const file = new File(["a,b"], "dairy.csv", { type: "text/csv" });
    fireEvent.change(
      screen.getByLabelText("Logger file", {
        selector: "#file-Dairy",
      }),
      { target: { files: [file] } },
    );
    fireEvent.click(screen.getByRole("button", { name: /upload week/i }));
    expect(
      await screen.findByText(/choose which logger wrote this file/i),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText("Logger", { selector: "#logger-Dairy" }),
      { target: { value: "TL-0231" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /upload week/i }));

    await waitFor(() => {
      const weekly = fetchMock.mock.calls.find(
        (call) => String(call[0]) === "/api/uploads/weekly",
      );
      expect(weekly).toBeDefined();
      const body = weekly?.[1]?.body;
      expect(body).toBeInstanceOf(FormData);
      const form = body as FormData;
      expect(form.get("branch")).toBe("Haifa");
      expect(form.get("assignments")).toBe(
        JSON.stringify({
          "dairy.csv": { fridge: "Dairy", loggerId: "TL-0231" },
        }),
      );
    });
    expect(
      await screen.findByText(/stored 4 new readings/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/skipped 1 duplicate/i)).toBeInTheDocument();
  });

  it("shows missing assignment filenames from a 422", async () => {
    mockUploadApi({ weeklyStatus: 422 });
    window.history.replaceState({}, "", "/upload");
    render(<App />);

    fireEvent.change(await screen.findByLabelText("Bakery"), {
      target: { value: "Haifa" },
    });
    await screen.findByText("Dairy");
    fireEvent.change(
      screen.getByLabelText("Logger", { selector: "#logger-Walk-in" }),
      { target: { value: "TL-0233" } },
    );
    fireEvent.change(
      screen.getByLabelText("Logger file", { selector: "#file-Walk-in" }),
      {
        target: {
          files: [new File(["a"], "dairy.csv", { type: "text/csv" })],
        },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: /upload week/i }));

    expect(
      await screen.findByText(/still need fridge and logger: dairy.csv/i),
    ).toBeInTheDocument();
  });

  it("names each assigned logger when files are missing Time or Temp", async () => {
    mockUploadApi({
      weeklyStatus: 422,
      weeklyBody: {
        error: "Could not read files for Logger TL-0231, Logger TL-0233.",
        details: {
          fileErrors: [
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
          ],
        },
      },
    });
    window.history.replaceState({}, "", "/upload");
    render(<App />);

    fireEvent.change(await screen.findByLabelText("Bakery"), {
      target: { value: "Haifa" },
    });
    await screen.findByText("Dairy");
    fireEvent.change(
      screen.getByLabelText("Logger", { selector: "#logger-Dairy" }),
      { target: { value: "TL-0231" } },
    );
    fireEvent.change(
      screen.getByLabelText("Logger file", { selector: "#file-Dairy" }),
      {
        target: {
          files: [new File(["a"], "dairy.csv", { type: "text/csv" })],
        },
      },
    );
    fireEvent.change(
      screen.getByLabelText("Logger", { selector: "#logger-Walk-in" }),
      { target: { value: "TL-0233" } },
    );
    fireEvent.change(
      screen.getByLabelText("Logger file", { selector: "#file-Walk-in" }),
      {
        target: {
          files: [new File(["a"], "walk-in.csv", { type: "text/csv" })],
        },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: /upload week/i }));

    expect(
      await screen.findByText(
        /could not read files for logger tl-0231, logger tl-0233/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /logger tl-0231 \(dairy\): missing required time or temp/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /logger tl-0233 \(walk-in\): missing required time or temp/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Missing required Time or Temp column", {
        selector: "#file-Dairy-error",
      }),
    ).toBeInTheDocument();
  });
});
