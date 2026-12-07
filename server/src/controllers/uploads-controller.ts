import type { Database } from "better-sqlite3";
import type { Request, Response } from "express";
import { httpError } from "../errors.js";
import { parseWithSchema } from "../middleware/validate.js";
import {
  weeklyAssignmentsSchema,
  weeklyBranchSchema,
} from "../schemas/upload.js";
import {
  ingestWeekly,
  previewFiles,
  sanitizeUploadFiles,
  type WeeklyAssignments,
} from "../services/ingest-service.js";
import type { UploadFile } from "../types/upload.js";

/**
 * Parse-only bulk preview. Combined vs raw per filename; no identity guesses.
 *
 * @param _db - Unused (preview does not persist)
 * @param req - Multipart `files`
 * @param res - Preview JSON
 */
export function previewUploads(
  _db: Database,
  req: Request,
  res: Response,
): void {
  const result = previewFiles(toUploadFiles(req));
  if (!result.ok) {
    throw httpError(422, result.reason, { filename: result.filename });
  }
  res.json(result);
}

/**
 * Persist one location's weekly logger dumps.
 *
 * @param db - Open database
 * @param req - Multipart `files`, `branch`, `assignments`
 * @param res - Insert counts
 */
export function ingestWeeklyUploads(
  db: Database,
  req: Request,
  res: Response,
): void {
  const branch = parseWithSchema(
    weeklyBranchSchema,
    req.body?.branch,
    "Invalid branch",
  );
  const assignments = readWeeklyAssignments(req);
  const result = ingestWeekly(db, toUploadFiles(req), branch, assignments);
  if (!result.ok) {
    throw httpError(422, result.reason, {
      filename: result.filename,
      missingAssignments: result.missingAssignments,
      fileErrors: result.fileErrors,
    });
  }
  res.json(result);
}

/**
 * @param req - After multer
 * @returns Service file list with sanitized basenames
 */
function toUploadFiles(req: Request): UploadFile[] {
  const files = req.files;
  if (!Array.isArray(files) || files.length === 0) {
    throw httpError(400, "Upload at least one CSV or Excel file");
  }
  const uploaded = sanitizeUploadFiles(
    files.map((file) => ({
      buffer: file.buffer,
      originalFilename: file.originalname,
    })),
  );
  if (uploaded.length === 0) {
    throw httpError(400, "Upload at least one CSV or Excel file");
  }
  return uploaded;
}

/**
 * Reads multipart `assignments` JSON: filename → `{ fridge, loggerId }`.
 *
 * @param req - After multer
 */
function readWeeklyAssignments(req: Request): WeeklyAssignments {
  const raw: unknown = req.body?.assignments;
  if (raw === undefined || raw === "") {
    throw httpError(400, "assignments is required");
  }
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      throw httpError(400, "assignments must be JSON");
    }
  }
  return parseWithSchema(
    weeklyAssignmentsSchema,
    parsed,
    "Invalid assignments",
  );
}
