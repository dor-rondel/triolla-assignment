/**
 * Bulk preview and persist. Sequential on this thread — weekly volume is ~3k
 * rows, so worker threads would add SQLite/connection complexity without UX gain.
 */
import path from "node:path";
import type { Database } from "better-sqlite3";
import { insertReadings } from "../db/repositories/readings-repo.js";
import { parseFile } from "../parse/parse-file.js";
import type { RawEntry } from "../types/entry.js";
import type {
  FileIdentity,
  IngestFileError,
  IngestFileResult,
  IngestResult,
  PreviewFileResult,
  PreviewResult,
  UploadFile,
} from "../types/upload.js";
import {
  findCatalogBranch,
  isBranchFridge,
  isBranchLogger,
} from "../util/branch-catalog.js";
import {
  normalizeLoggerId,
  normalizeEntries,
  normalizeName,
} from "../util/normalize.js";

type PreparedFile = {
  filename: string;
  kind: "combined" | "raw";
  entries: ReturnType<typeof normalizeEntries>["entries"];
  skipped: PreviewFileResult["skipped"];
  rejected: IngestFileResult["rejected"];
};

/** Fridge + logger Summer picked for one weekly raw file. */
export type WeeklyFileAssignment = {
  fridge: string;
  loggerId: string;
};

export type WeeklyAssignments = Readonly<Record<string, WeeklyFileAssignment>>;

/**
 * Strips directory components from an upload filename so assignment keys
 * cannot be confused with path-like `originalname` values.
 *
 * @param originalFilename - Multer `originalname`
 * @returns Basename, or empty when the name is `.` / `..`
 */
export function sanitizeUploadFilename(originalFilename: string): string {
  const base = path.basename(originalFilename.split("\0").join("").trim());
  if (base.length === 0 || base === "." || base === "..") {
    return "";
  }
  return base;
}

/**
 * Parses every file and reports combined vs raw. Does not write the database.
 * Stops on the first unreadable file.
 *
 * @param files - Multipart attachments
 * @returns Per-file kinds, or a file-level reason
 */
export function previewFiles(files: readonly UploadFile[]): PreviewResult {
  if (files.length === 0) {
    return { ok: false, reason: "Upload at least one CSV or Excel file" };
  }

  const results: PreviewFileResult[] = [];
  for (const file of files) {
    const filename = requireFilename(file);
    if (filename === undefined) {
      return { ok: false, reason: "Invalid filename" };
    }
    const parsed = parseFile(file.buffer, filename);
    if (!parsed.ok) {
      return {
        ok: false,
        reason: parsed.reason,
        filename,
      };
    }
    results.push({
      filename,
      kind: parsed.kind,
      rowCount: parsed.rows.length,
      skipped: parsed.skipped,
    });
  }
  return { ok: true, files: results };
}

/**
 * Weekly location form: every file must be raw. Identity comes from the form
 * (branch field + per-file fridge/logger). Fridge and logger must both belong
 * to that bakery; the logger does not have to sit in that fridge today.
 *
 * @param db - Open database
 * @param files - Multipart attachments
 * @param branch - City chosen as step one
 * @param assignments - Filename → fridge + logger
 */
export function ingestWeekly(
  db: Database,
  files: readonly UploadFile[],
  branch: string,
  assignments: WeeklyAssignments,
): IngestResult {
  if (files.length === 0) {
    return { ok: false, reason: "Upload at least one CSV or Excel file" };
  }

  const catalogBranch = findCatalogBranch(branch);
  if (catalogBranch === undefined) {
    return { ok: false, reason: "Unknown branch" };
  }

  const prepared: PreparedFile[] = [];
  const missingAssignments: string[] = [];
  const fileErrors: IngestFileError[] = [];
  const usedLoggers = new Set<string>();

  for (const file of files) {
    const filename = requireFilename(file);
    if (filename === undefined) {
      fileErrors.push({
        filename: file.originalFilename,
        reason: "Invalid filename",
      });
      continue;
    }

    const picked = assignments[filename];
    const parsed = parseFile(file.buffer, filename);
    if (!parsed.ok) {
      fileErrors.push(fileError(filename, parsed.reason, picked));
      continue;
    }
    if (parsed.kind !== "raw") {
      fileErrors.push(
        fileError(
          filename,
          "This upload only accepts logger dumps (time and temperature).",
          picked,
        ),
      );
      continue;
    }

    if (picked === undefined) {
      missingAssignments.push(filename);
      continue;
    }
    if (!isBranchFridge(catalogBranch.name, picked.fridge)) {
      fileErrors.push(
        fileError(
          filename,
          `Unknown fridge ${picked.fridge} at ${catalogBranch.name}`,
          picked,
        ),
      );
      continue;
    }
    if (!isBranchLogger(catalogBranch.name, picked.loggerId)) {
      fileErrors.push(
        fileError(
          filename,
          `Logger ${picked.loggerId} is not a ${catalogBranch.name} logger`,
          picked,
        ),
      );
      continue;
    }
    const logger = normalizeLoggerId(picked.loggerId);
    if (usedLoggers.has(logger)) {
      fileErrors.push(
        fileError(
          filename,
          `Logger ${logger} is already used on another fridge in this upload`,
          picked,
        ),
      );
      continue;
    }
    usedLoggers.add(logger);

    const identity = catalogIdentity(
      catalogBranch.name,
      picked.fridge,
      picked.loggerId,
    );
    const rawRows = stampIdentity(parsed.rows, identity);
    const { entries, rejected } = normalizeEntries(rawRows);
    prepared.push({
      filename,
      kind: "raw",
      entries,
      skipped: parsed.skipped,
      rejected: rejected.map((row) => ({
        index: row.index,
        reason: row.reason,
      })),
    });
  }

  if (fileErrors.length > 0) {
    return {
      ok: false,
      reason: summarizeFileErrors(fileErrors),
      filename: fileErrors[0]?.filename,
      fileErrors,
      ...(missingAssignments.length > 0 ? { missingAssignments } : {}),
    };
  }

  if (missingAssignments.length > 0) {
    return {
      ok: false,
      reason: "Raw files need fridge and logger before they can be stored",
      missingAssignments,
    };
  }

  return persistPrepared(db, prepared);
}

/**
 * @param filename - Sanitized basename
 * @param reason - Parser or catalog message
 * @param picked - Form assignment when present
 */
function fileError(
  filename: string,
  reason: string,
  picked: WeeklyFileAssignment | undefined,
): IngestFileError {
  const error: IngestFileError = { filename, reason };
  if (picked !== undefined) {
    error.loggerId = picked.loggerId;
    error.fridge = picked.fridge;
  }
  return error;
}

/**
 * Top-level 422 `error` string. Names every logger (or filename) so a banner
 * is enough even when slot mapping is missing.
 *
 * @param errors - Collected weekly file failures
 */
export function summarizeFileErrors(
  errors: readonly IngestFileError[],
): string {
  if (errors.length === 1) {
    const only = errors[0];
    if (only === undefined) {
      return "Could not read the logger file";
    }
    const who =
      only.loggerId !== undefined ? `Logger ${only.loggerId}` : only.filename;
    return `${who}: ${only.reason}`;
  }
  const names = errors.map((row) =>
    row.loggerId !== undefined ? `Logger ${row.loggerId}` : row.filename,
  );
  return `Could not read files for ${names.join(", ")}.`;
}

/**
 * Combined spreadsheet ingest for `npm run seed` (and a future nice-to-have
 * historical form). Not mounted as an HTTP route. Raw logger dumps are rejected.
 *
 * @param db - Open database
 * @param files - Combined CSV/Excel attachments
 */
export function ingestHistorical(
  db: Database,
  files: readonly UploadFile[],
): IngestResult {
  if (files.length === 0) {
    return { ok: false, reason: "Upload at least one CSV or Excel file" };
  }

  const prepared: PreparedFile[] = [];
  for (const file of files) {
    const filename = requireFilename(file);
    if (filename === undefined) {
      return { ok: false, reason: "Invalid filename" };
    }
    const parsed = parseFile(file.buffer, filename);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason, filename };
    }
    if (parsed.kind !== "combined") {
      return {
        ok: false,
        reason:
          "Historical ingest only accepts combined spreadsheets (logger, branch, fridge, time, temp).",
        filename,
      };
    }
    const { entries, rejected } = normalizeEntries(parsed.rows);
    prepared.push({
      filename,
      kind: "combined",
      entries,
      skipped: parsed.skipped,
      rejected: rejected.map((row) => ({
        index: row.index,
        reason: row.reason,
      })),
    });
  }

  return persistPrepared(db, prepared);
}

/**
 * @param files - Incoming multipart files
 * @returns Sanitized copies; drops files whose names cannot be used as keys
 */
export function sanitizeUploadFiles(
  files: readonly UploadFile[],
): UploadFile[] {
  return files.flatMap((file) => {
    const originalFilename = sanitizeUploadFilename(file.originalFilename);
    if (originalFilename.length === 0) {
      return [];
    }
    return [{ buffer: file.buffer, originalFilename }];
  });
}

function requireFilename(file: UploadFile): string | undefined {
  const filename = sanitizeUploadFilename(file.originalFilename);
  return filename.length === 0 ? undefined : filename;
}

function persistPrepared(
  db: Database,
  prepared: readonly PreparedFile[],
): IngestResult {
  const fileResults: IngestFileResult[] = [];
  let inserted = 0;
  let skippedDuplicates = 0;

  const persist = db.transaction(() => {
    for (const file of prepared) {
      const result = insertReadings(db, file.entries, file.filename);
      inserted += result.inserted;
      skippedDuplicates += result.skippedDuplicates;
      fileResults.push({
        filename: file.filename,
        kind: file.kind,
        inserted: result.inserted,
        skippedDuplicates: result.skippedDuplicates,
        skipped: file.skipped,
        rejected: file.rejected,
      });
    }
  });
  persist();

  return { ok: true, inserted, skippedDuplicates, files: fileResults };
}

function catalogIdentity(
  branch: string,
  fridge: string,
  loggerId: string,
): FileIdentity {
  return {
    branch: normalizeName(branch),
    fridge: normalizeName(fridge),
    loggerId: normalizeLoggerId(loggerId),
  };
}

/**
 * @param rows - Time/temp rows from a raw logger file
 * @param identity - Picker values for that filename
 * @returns Rows ready for {@link normalizeEntries}
 */
function stampIdentity(
  rows: readonly { recordedAt: string; temperature: string | number | null }[],
  identity: FileIdentity,
): RawEntry[] {
  return rows.map((row) => ({
    loggerId: identity.loggerId,
    branch: identity.branch,
    fridge: identity.fridge,
    recordedAt: row.recordedAt,
    temperature: row.temperature,
  }));
}
