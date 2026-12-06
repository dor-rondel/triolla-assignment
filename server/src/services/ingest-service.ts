/**
 * Bulk preview and persist. Sequential on this thread — weekly volume is ~3k
 * rows, so worker threads would add SQLite/connection complexity without UX gain.
 */
import type { Database } from "better-sqlite3";
import { insertReadings } from "../db/repositories/readings-repo.js";
import { parseFile } from "../parse/parse-file.js";
import type { RawEntry } from "../types/entry.js";
import type {
  FileIdentity,
  IngestFileResult,
  IngestResult,
  PreviewFileResult,
  PreviewResult,
  UploadAssignments,
  UploadFile,
} from "../types/upload.js";
import { normalizeEntries } from "../util/normalize.js";

type PreparedFile = {
  filename: string;
  kind: "combined" | "raw";
  entries: ReturnType<typeof normalizeEntries>["entries"];
  skipped: PreviewFileResult["skipped"];
  rejected: IngestFileResult["rejected"];
};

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
    const parsed = parseFile(file.buffer, file.originalFilename);
    if (!parsed.ok) {
      return {
        ok: false,
        reason: parsed.reason,
        filename: file.originalFilename,
      };
    }
    results.push({
      filename: file.originalFilename,
      kind: parsed.kind,
      rowCount: parsed.rows.length,
      skipped: parsed.skipped,
    });
  }
  return { ok: true, files: results };
}

/**
 * Parses the whole batch first. Any unreadable file or raw file without
 * identity returns `{ ok: false }` and writes nothing. Combined files ignore
 * `assignments` (including a historical spreadsheet used to backfill). Persist
 * runs in one outer transaction. There is no date window — older timestamps
 * store as older readings; duplicates follow first-write-wins.
 *
 * @param db - Open database
 * @param files - Multipart attachments
 * @param assignments - Filename → identity for raw dumps
 * @returns Totals plus per-file counts, or a batch-level reason
 */
export function ingestFiles(
  db: Database,
  files: readonly UploadFile[],
  assignments: UploadAssignments,
): IngestResult {
  if (files.length === 0) {
    return { ok: false, reason: "Upload at least one CSV or Excel file" };
  }

  const prepared: PreparedFile[] = [];
  const missingAssignments: string[] = [];

  for (const file of files) {
    const parsed = parseFile(file.buffer, file.originalFilename);
    if (!parsed.ok) {
      return {
        ok: false,
        reason: parsed.reason,
        filename: file.originalFilename,
      };
    }

    if (parsed.kind === "raw") {
      const identity = assignments[file.originalFilename];
      if (identity === undefined) {
        missingAssignments.push(file.originalFilename);
        continue;
      }
      const rawRows = stampIdentity(parsed.rows, identity);
      const { entries, rejected } = normalizeEntries(rawRows);
      prepared.push({
        filename: file.originalFilename,
        kind: "raw",
        entries,
        skipped: parsed.skipped,
        rejected: rejected.map((row) => ({
          index: row.index,
          reason: row.reason,
        })),
      });
      continue;
    }

    const { entries, rejected } = normalizeEntries(parsed.rows);
    prepared.push({
      filename: file.originalFilename,
      kind: "combined",
      entries,
      skipped: parsed.skipped,
      rejected: rejected.map((row) => ({
        index: row.index,
        reason: row.reason,
      })),
    });
  }

  if (missingAssignments.length > 0) {
    return {
      ok: false,
      reason:
        "Raw files need branch, logger, and fridge before they can be stored",
      missingAssignments,
    };
  }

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
