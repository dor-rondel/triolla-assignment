/**
 * `fetch` wrapper that returns a result union. Expected HTTP errors are not thrown.
 */

/** Message used when the caller aborts. {@link unwrap} rethrows this as `AbortError`. */
export const ABORT_MESSAGE = "Request aborted";

/**
 * Successful JSON (or empty 204) body.
 */
export type HttpSuccess<T> = {
  ok: true;
  data: T;
};

/**
 * Failed call. `status` is `0` for network failures, non-JSON success bodies, and aborts.
 *
 * @property details - Server `details` object when the error JSON included one
 */
export type HttpFailure = {
  ok: false;
  status: number;
  message: string;
  details?: unknown;
};

/** Discriminated fetch outcome. Query functions turn `ok: false` into {@link ApiError}. */
export type HttpResult<T> = HttpSuccess<T> | HttpFailure;

/**
 * Options for {@link requestJson}. Do not set `Content-Type` on `FormData` bodies.
 */
export type RequestJsonInit = {
  method?: "GET" | "POST";
  body?: BodyInit;
  signal?: AbortSignal;
};

/**
 * Error Query stores for 4xx, 5xx, and network failures.
 * Aborts are not this type — they rethrow `AbortError` so Query cancels quietly.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  /**
   * @param status - HTTP status, or `0` when there was no response
   * @param message - Server `error` string, or a local fallback
   * @param details - Optional structured payload (`missingAssignments`, Zod flatten)
   */
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

/**
 * GET or POST JSON. 4xx/5xx become `{ ok: false }` using `{ error, details? }`.
 * Status 204 (demo reset) is `{ ok: true, data: undefined }`.
 *
 * @param path - Absolute path such as `/api/fridges`
 * @param init - Method, body, and abort signal
 * @returns Parsed result; never throws for HTTP or network failure
 */
export async function requestJson<T>(
  path: string,
  init: RequestJsonInit = {},
): Promise<HttpResult<T>> {
  try {
    const response = await fetch(path, {
      method: init.method ?? "GET",
      body: init.body,
      signal: init.signal,
    });
    if (response.status === 204) {
      return { ok: true, data: undefined as T };
    }
    return await parseBody<T>(response);
  } catch (error: unknown) {
    if (isAbortError(error)) {
      return { ok: false, status: 0, message: ABORT_MESSAGE };
    }
    const message = error instanceof Error ? error.message : "Network error";
    return { ok: false, status: 0, message };
  }
}

/**
 * @param result - Outcome from {@link requestJson}
 * @returns `data` when `ok`
 * @throws DOMException `AbortError` when the request was aborted
 * @throws ApiError for every other failure
 */
export function unwrap<T>(result: HttpResult<T>): T {
  if (result.ok) {
    return result.data;
  }
  if (result.status === 0 && result.message === ABORT_MESSAGE) {
    throw new DOMException(ABORT_MESSAGE, "AbortError");
  }
  throw new ApiError(result.status, result.message, result.details);
}

/**
 * @param response - Fetch response that is not 204
 * @returns Success data or a failure result
 */
async function parseBody<T>(response: Response): Promise<HttpResult<T>> {
  const text = await response.text();
  if (text.trim().length === 0) {
    if (response.ok) {
      return { ok: true, data: undefined as T };
    }
    return { ok: false, status: response.status, message: "Request failed" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return {
      ok: false,
      status: response.ok ? 0 : response.status,
      message: response.ok ? "Response was not JSON" : "Request failed",
    };
  }

  if (!response.ok) {
    return errorResult(response.status, parsed);
  }
  return { ok: true, data: parsed as T };
}

/**
 * @param status - HTTP status
 * @param parsed - JSON body
 * @returns Failure using `error` when it is a string
 */
function errorResult(status: number, parsed: unknown): HttpFailure {
  if (isRecord(parsed) && typeof parsed.error === "string") {
    const failure: HttpFailure = {
      ok: false,
      status,
      message: parsed.error,
    };
    if ("details" in parsed && parsed.details !== undefined) {
      failure.details = parsed.details;
    }
    return failure;
  }
  return { ok: false, status, message: "Request failed" };
}

/**
 * @param value - Unknown JSON
 * @returns True for a plain object
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param error - Rejection from `fetch`
 * @returns True for abort, including environments that throw `Error` not `DOMException`
 */
function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException || error instanceof Error) &&
    error.name === "AbortError"
  );
}
