import type { NextFunction, Request, Response } from "express";
import { MulterError } from "multer";
import { isAppError } from "../errors.js";

/**
 * Turns {@link AppError} and Multer limit errors into JSON `{ error }`.
 * Unknown errors become 500 without leaking internals.
 *
 * @param error - Thrown value
 * @param _req - Unused
 * @param res - Response
 * @param _next - Required so Express treats this as an error handler
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  void next;
  if (error instanceof MulterError) {
    res.status(400).json({ error: multerMessage(error) });
    return;
  }

  if (isAppError(error)) {
    const body: { error: string; details?: unknown } = { error: error.message };
    if (error.details !== undefined) {
      body.details = error.details;
    }
    res.status(error.status).json(body);
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Internal server error" });
}

/**
 * @param error - Multer limit / unexpected field
 * @returns Client-facing message
 */
function multerMessage(error: MulterError): string {
  if (error.code === "LIMIT_FILE_COUNT") {
    return "Too many files in one upload";
  }
  if (error.code === "LIMIT_FILE_SIZE") {
    return "A file is larger than 10MB";
  }
  return error.message;
}
