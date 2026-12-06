import type { Database } from "better-sqlite3";
import type { Request, Response } from "express";
import { httpError } from "../errors.js";
import { parseWithSchema } from "../middleware/validate.js";
import { assignmentsSchema, toUploadAssignments } from "../schemas/upload.js";
import { ingestFiles, previewFiles } from "../services/ingest-service.js";
import type { UploadAssignments, UploadFile } from "../types/upload.js";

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
 * Persist a bulk upload. Raw files require `assignments` keyed by filename.
 *
 * @param db - Open database
 * @param req - Multipart `files` plus optional `assignments` JSON field
 * @param res - Insert counts
 */
export function ingestUploads(db: Database, req: Request, res: Response): void {
  const result = ingestFiles(db, toUploadFiles(req), readAssignments(req));
  if (!result.ok) {
    throw httpError(422, result.reason, {
      filename: result.filename,
      missingAssignments: result.missingAssignments,
    });
  }
  res.json(result);
}

/**
 * @param req - After multer
 * @returns Service file list
 */
function toUploadFiles(req: Request): UploadFile[] {
  const files = req.files;
  if (!Array.isArray(files) || files.length === 0) {
    throw httpError(400, "Upload at least one CSV or Excel file");
  }
  return files.map((file) => ({
    buffer: file.buffer,
    originalFilename: file.originalname,
  }));
}

/**
 * Reads the multipart text field `assignments` (JSON object).
 * Missing or empty means every file is combined (or ingest will 422 raw files).
 *
 * @param req - After multer
 * @returns Filename → identity map
 */
function readAssignments(req: Request): UploadAssignments {
  const raw: unknown = req.body?.assignments;
  if (raw === undefined || raw === "") {
    return {};
  }
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      throw httpError(400, "assignments must be JSON");
    }
  }
  return toUploadAssignments(
    parseWithSchema(assignmentsSchema, parsed, "Invalid assignments"),
  );
}
