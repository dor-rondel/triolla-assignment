/**
 * Fridge and logger Summer picked for one weekly file.
 * Branch is a separate form field, not part of this object.
 */
export type WeeklyFileAssignment = {
  fridge: string;
  loggerId: string;
};

/** A parser or normalize skip, without the raw row. */
export type UploadSkippedRow = {
  index: number;
  reason: string;
};

/** Persist outcome for one file in a weekly batch. */
export type IngestFileResult = {
  filename: string;
  kind: "combined" | "raw";
  inserted: number;
  skippedDuplicates: number;
  skipped: UploadSkippedRow[];
  rejected: UploadSkippedRow[];
};

/**
 * `POST /api/uploads/weekly` success body. Failures are HTTP 422, not `ok: false` here.
 */
export type IngestSuccess = {
  ok: true;
  inserted: number;
  skippedDuplicates: number;
  files: IngestFileResult[];
};

/** One unreadable or rejected weekly file, from 422 `details.fileErrors`. */
export type UploadFileError = {
  filename: string;
  reason: string;
  loggerId?: string;
  fridge?: string;
};

/**
 * Extra fields the error middleware puts on `details` for a rejected upload.
 *
 * @property missingAssignments - Raw filenames that still need fridge and logger
 * @property fileErrors - Every failed file, with the logger Summer picked
 */
export type UploadErrorDetails = {
  filename?: string;
  missingAssignments?: string[];
  fileErrors?: readonly UploadFileError[];
};

/** Weekly multipart body. Empty slots are omitted by the caller. */
export type WeeklyUploadInput = {
  branch: string;
  assignments: Readonly<Record<string, WeeklyFileAssignment>>;
  files: readonly File[];
};
