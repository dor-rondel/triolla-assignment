/**
 * HTTP failures that the error middleware turns into `{ error }` JSON.
 * Expected ingest/parse problems use this instead of thrown control flow in util.
 */

/**
 * An Error carrying an HTTP status and optional structured details.
 */
export type AppError = Error & {
  status: number;
  details?: unknown;
};

/**
 * @param error - Caught value
 * @returns True when {@link httpError} produced it
 */
export function isAppError(error: unknown): error is AppError {
  return (
    error instanceof Error &&
    "status" in error &&
    typeof (error as AppError).status === "number"
  );
}

/**
 * @param status - HTTP status (400 / 422 / …)
 * @param message - Shown as `error` in the JSON body
 * @param details - Optional extra fields (filenames, Zod flatten)
 * @returns Error the middleware serializes
 */
export function httpError(
  status: number,
  message: string,
  details?: unknown,
): AppError {
  const error = new Error(message) as AppError;
  error.status = status;
  if (details !== undefined) {
    error.details = details;
  }
  return error;
}
