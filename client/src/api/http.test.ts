import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ABORT_MESSAGE,
  ApiError,
  requestJson,
  unwrap,
  type HttpResult,
} from "./http";

describe("requestJson", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON on 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    const result = await requestJson<{ ok: boolean }>("/api/health");

    expect(result).toEqual({ ok: true, data: { ok: true } });
  });

  it("returns the error string and details on 422 without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: "Missing assignments",
              details: { missingAssignments: ["dairy.csv"] },
            }),
            { status: 422, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    const result = await requestJson("/api/uploads/weekly", { method: "POST" });

    expect(result).toEqual({
      ok: false,
      status: 422,
      message: "Missing assignments",
      details: { missingAssignments: ["dairy.csv"] },
    });
  });

  it("treats 204 as success with no data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );

    const result = await requestJson<undefined>("/api/demo/reset", {
      method: "POST",
    });

    expect(result).toEqual({ ok: true, data: undefined });
  });

  it("fails when a 200 body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 200 })),
    );

    const result = await requestJson("/api/health");

    expect(result).toEqual({
      ok: false,
      status: 0,
      message: "Response was not JSON",
    });
  });

  it("returns status 0 when fetch rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );

    const result = await requestJson("/api/health");

    expect(result).toEqual({
      ok: false,
      status: 0,
      message: "Failed to fetch",
    });
  });

  it("returns an abort result when the signal fires", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException(ABORT_MESSAGE, "AbortError");
      }),
    );

    const result = await requestJson("/api/health");

    expect(result).toEqual({ ok: false, status: 0, message: ABORT_MESSAGE });
  });
});

describe("unwrap", () => {
  it("returns data on success", () => {
    const result: HttpResult<{ n: number }> = { ok: true, data: { n: 1 } };
    expect(unwrap(result)).toEqual({ n: 1 });
  });

  it("throws ApiError and keeps details", () => {
    const result: HttpResult<never> = {
      ok: false,
      status: 422,
      message: "Missing assignments",
      details: { missingAssignments: ["dairy.csv"] },
    };

    expect(() => unwrap(result)).toThrow(ApiError);
    try {
      unwrap(result);
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status: 422,
        message: "Missing assignments",
        details: { missingAssignments: ["dairy.csv"] },
      });
    }
  });

  it("rethrows abort as AbortError", () => {
    const result: HttpResult<never> = {
      ok: false,
      status: 0,
      message: ABORT_MESSAGE,
    };

    expect(() => unwrap(result)).toThrow(DOMException);
    try {
      unwrap(result);
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(DOMException);
      expect((error as DOMException).name).toBe("AbortError");
    }
  });
});
