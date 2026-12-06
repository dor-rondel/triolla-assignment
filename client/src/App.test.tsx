import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

describe("App", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the heading and healthy API status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ok: true }), {
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    render(<App />);

    expect(
      screen.getByRole("heading", { name: /squanchy bakery/i }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("API ok")).toBeInTheDocument();
    });
  });
});
