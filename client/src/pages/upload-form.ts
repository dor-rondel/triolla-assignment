import type {
  UploadErrorDetails,
  UploadFileError,
  WeeklyFileAssignment,
  WeeklyUploadInput,
} from "../types/upload";

/** Matches server multer cap (`MAX_FILE_BYTES`). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Matches server multer `fileFilter`. */
export const ALLOWED_UPLOAD_EXTENSIONS = [".csv", ".xlsx", ".xls"] as const;

/** One fridge row on the weekly form. Empty file + empty logger is skipped. */
export type FridgeSlotState = {
  loggerId: string;
  file: File | undefined;
};

/** Field-level messages for one fridge card. */
export type FridgeSlotErrors = {
  logger?: string;
  file?: string;
};

export type UploadFormOk = {
  ok: true;
  input: WeeklyUploadInput;
};

export type UploadFormInvalid = {
  ok: false;
  formError: string;
  slotErrors: Readonly<Record<string, FridgeSlotErrors>>;
};

export type UploadFormResult = UploadFormOk | UploadFormInvalid;

/**
 * Basename only, so a path-like `File.name` cannot be used as an assignment key.
 *
 * @param originalFilename - Browser `File.name`
 */
export function uploadBasename(originalFilename: string): string {
  const base = originalFilename
    .split("\0")
    .join("")
    .trim()
    .split(/[/\\]/)
    .pop();
  if (
    base === undefined ||
    base.length === 0 ||
    base === "." ||
    base === ".."
  ) {
    return "";
  }
  return base;
}

/**
 * @param filename - Already a basename
 */
export function uploadExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) {
    return "";
  }
  return filename.slice(dot).toLowerCase();
}

/**
 * Builds the weekly multipart body, or field errors. Empty fridge slots are omitted.
 *
 * @param branch - City from the bakery select
 * @param fridgeNames - Catalog fridge list for that city
 * @param slots - Logger + file per fridge name
 */
export function buildWeeklyUpload(
  branch: string,
  fridgeNames: readonly string[],
  slots: Readonly<Record<string, FridgeSlotState>>,
): UploadFormResult {
  if (branch.trim().length === 0) {
    return {
      ok: false,
      formError: "Pick a bakery first.",
      slotErrors: {},
    };
  }

  const slotErrors: Record<string, FridgeSlotErrors> = {};
  const files: File[] = [];
  const assignments: Record<string, WeeklyFileAssignment> = {};
  const usedLoggers = new Map<string, string>();
  const usedFilenames = new Map<string, string>();

  for (const fridge of fridgeNames) {
    const slot = slots[fridge] ?? { loggerId: "", file: undefined };
    const errors = validateSlot(fridge, slot, usedLoggers, usedFilenames);
    if (errors !== undefined) {
      slotErrors[fridge] = errors;
      continue;
    }
    if (slot.file === undefined) {
      continue;
    }
    const filename = uploadBasename(slot.file.name);
    files.push(slot.file);
    assignments[filename] = { fridge, loggerId: slot.loggerId };
    usedLoggers.set(slot.loggerId, fridge);
    usedFilenames.set(filename, fridge);
  }

  if (Object.keys(slotErrors).length > 0) {
    return {
      ok: false,
      formError: "Fix the fridge rows highlighted below.",
      slotErrors,
    };
  }

  if (files.length === 0) {
    return {
      ok: false,
      formError: "Attach at least one logger file.",
      slotErrors: {},
    };
  }

  return { ok: true, input: { branch, assignments, files } };
}

function validateSlot(
  fridge: string,
  slot: FridgeSlotState,
  usedLoggers: ReadonlyMap<string, string>,
  usedFilenames: ReadonlyMap<string, string>,
): FridgeSlotErrors | undefined {
  const hasFile = slot.file !== undefined;
  const hasLogger = slot.loggerId.trim().length > 0;
  if (!hasFile && !hasLogger) {
    return undefined;
  }

  const errors: FridgeSlotErrors = {};

  if (!hasLogger) {
    errors.logger = "Choose which logger wrote this file.";
  } else {
    const owner = usedLoggers.get(slot.loggerId);
    if (owner !== undefined && owner !== fridge) {
      errors.logger = `Already chosen for ${owner}.`;
    }
  }

  if (!hasFile) {
    errors.file = "Attach a file or clear the logger.";
  } else if (slot.file !== undefined) {
    const filename = uploadBasename(slot.file.name);
    const extension = uploadExtension(filename);
    if (filename.length === 0) {
      errors.file = "That filename cannot be used.";
    } else if (
      !ALLOWED_UPLOAD_EXTENSIONS.includes(
        extension as (typeof ALLOWED_UPLOAD_EXTENSIONS)[number],
      )
    ) {
      errors.file = "Use a CSV or Excel file.";
    } else if (slot.file.size > MAX_UPLOAD_BYTES) {
      errors.file = "File is over 10MB.";
    } else {
      const owner = usedFilenames.get(filename);
      if (owner !== undefined && owner !== fridge) {
        errors.file = `Same filename as ${owner}. Rename one file.`;
      }
    }
  }

  return Object.keys(errors).length > 0 ? errors : undefined;
}

/**
 * @param details - ApiError.details from a weekly 422
 */
export function readUploadErrorDetails(details: unknown): UploadErrorDetails {
  if (typeof details !== "object" || details === null) {
    return {};
  }
  const record = details as Record<string, unknown>;
  const parsed: UploadErrorDetails = {};
  if (typeof record.filename === "string") {
    parsed.filename = record.filename;
  }
  if (Array.isArray(record.missingAssignments)) {
    parsed.missingAssignments = record.missingAssignments.filter(
      (row): row is string => typeof row === "string",
    );
  }
  if (Array.isArray(record.fileErrors)) {
    parsed.fileErrors = record.fileErrors.flatMap((row) => {
      const error = readFileError(row);
      return error === undefined ? [] : [error];
    });
  }
  return parsed;
}

/**
 * Banner line that names the logger Summer still has to fix.
 *
 * @param error - One weekly file failure
 */
export function fileErrorLine(error: UploadFileError): string {
  if (error.loggerId !== undefined) {
    const fridge = error.fridge !== undefined ? ` (${error.fridge})` : "";
    return `Logger ${error.loggerId}${fridge}: ${error.reason}`;
  }
  return `${error.filename}: ${error.reason}`;
}

/**
 * Pins parse/catalog errors onto the fridge card that sent the file.
 *
 * @param errors - 422 fileErrors
 */
export function slotErrorsFromFileErrors(
  errors: readonly UploadFileError[],
): Record<string, FridgeSlotErrors> {
  const slotErrors: Record<string, FridgeSlotErrors> = {};
  for (const error of errors) {
    if (error.fridge === undefined) {
      continue;
    }
    slotErrors[error.fridge] = { file: error.reason };
  }
  return slotErrors;
}

function readFileError(value: unknown): UploadFileError | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.filename !== "string" ||
    typeof record.reason !== "string"
  ) {
    return undefined;
  }
  const error: UploadFileError = {
    filename: record.filename,
    reason: record.reason,
  };
  if (typeof record.loggerId === "string") {
    error.loggerId = record.loggerId;
  }
  if (typeof record.fridge === "string") {
    error.fridge = record.fridge;
  }
  return error;
}
