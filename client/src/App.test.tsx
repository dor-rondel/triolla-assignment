import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

describe("App", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("renders the shell heading and upload nav", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("/api/catalog")) {
          return new Response(JSON.stringify({ branches: [] }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ fridges: [], total: 0, page: 1, limit: 12 }),
          { headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    render(<App />);

    expect(
      screen.getByRole("heading", { name: /fridges/i }),
    ).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: /primary/i });
    expect(
      within(nav).getByRole("link", { name: /^upload$/i }),
    ).toHaveAttribute("href", "/upload");
    expect(await screen.findByText(/no readings yet/i)).toBeInTheDocument();
  });

  it("redirects unknown paths home", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("/api/catalog")) {
          return new Response(JSON.stringify({ branches: [] }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ fridges: [], total: 0, page: 1, limit: 12 }),
          { headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    window.history.replaceState({}, "", "/not-a-page");
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: /fridges/i }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });
});
