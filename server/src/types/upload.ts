import type { SkippedParseRow } from "../parse/parse-file.js";

/**
 * Bytes plus the original filename. Filename is for the extension and for
 * matching raw-file assignments — never used to guess branch or fridge.
 */
export type UploadFile = {
  buffer: Buffer;
  originalFilename: string;
};

/**
 * Branch, logger, and fridge Summer picked for one raw logger dump.
 */
export type FileIdentity = {
  branch: string;
  loggerId: string;
  fridge: string;
};

/**
 * Assignments keyed by the uploaded `originalFilename`.
 * Combined files ignore this map.
 */
export type UploadAssignments = Readonly<Record<string, FileIdentity>>;

/**
 * One file in a preview response. Identity is never filled in for raw files.
 */
export type PreviewFileResult = {
  filename: string;
  kind: "combined" | "raw";
  rowCount: number;
  skipped: SkippedParseRow[];
};

/** All files parsed; nothing persisted. */
export type PreviewSuccess = {
  ok: true;
  files: PreviewFileResult[];
};

/** A file could not be parsed. Preview stops; later files are not reported. */
export type PreviewFailure = {
  ok: false;
  reason: string;
  filename?: string;
};

export type PreviewResult = PreviewSuccess | PreviewFailure;

/**
 * Normalize rejection without the raw payload (enough for the UI).
 */
export type IngestRejectedRow = {
  index: number;
  reason: string;
};

/**
 * Persist outcome for one file in a batch.
 */
export type IngestFileResult = {
  filename: string;
  kind: "combined" | "raw";
  inserted: number;
  skippedDuplicates: number;
  skipped: SkippedParseRow[];
  rejected: IngestRejectedRow[];
};

/** Whole batch wrote (or skipped duplicates). */
export type IngestSuccess = {
  ok: true;
  inserted: number;
  skippedDuplicates: number;
  files: IngestFileResult[];
};

/**
 * One file that blocked the weekly batch. Logger/fridge come from the form
 * picker when Summer already chose them.
 */
export type IngestFileError = {
  filename: string;
  reason: string;
  loggerId?: string;
  fridge?: string;
};

/**
 * Nothing was written. `missingAssignments` lists raw filenames that still
 * need branch / logger / fridge. `fileErrors` lists every unreadable or
 * rejected file (parse, combined sheet, unknown fridge/logger) so the form
 * can name more than one logger to fix.
 */
export type IngestFailure = {
  ok: false;
  reason: string;
  filename?: string;
  missingAssignments?: string[];
  fileErrors?: IngestFileError[];
};

export type IngestResult = IngestSuccess | IngestFailure;
