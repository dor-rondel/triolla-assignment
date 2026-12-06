/**
 * Maps logger-file header names onto a small set of column roles.
 * Matching is alias-based (order does not matter). The parser does not guess
 * missing branch/logger/fridge from the filename or other columns.
 */

/** Roles a header cell can fill. */
export type ColumnRole = "time" | "temp" | "logger" | "branch" | "fridge";

/**
 * Combined sheet: identity columns are all present, so ingest can skip the picker.
 *
 * @property kind - Discriminator
 * @property time / temp / logger / branch / fridge - 0-based header indexes
 */
export type CombinedColumnMap = {
  kind: "combined";
  time: number;
  temp: number;
  logger: number;
  branch: number;
  fridge: number;
};

/**
 * Raw logger dump: time and temperature only.
 *
 * @property kind - Discriminator
 * @property time / temp - 0-based header indexes
 */
export type RawColumnMap = {
  kind: "raw";
  time: number;
  temp: number;
};

/**
 * Header classification. `error` is a whole-file failure (do not invent columns).
 */
export type DetectColumnsResult =
  CombinedColumnMap | RawColumnMap | { kind: "error"; reason: string };

const ROLE_ALIASES: Record<ColumnRole, ReadonlySet<string>> = {
  time: new Set(["time", "timestamp", "date", "datetime", "recorded at"]),
  temp: new Set(["temp", "temperature", "temp c", "celsius"]),
  logger: new Set(["logger", "logger id"]),
  branch: new Set(["branch"]),
  fridge: new Set(["fridge"]),
};

/**
 * Trims, lowercases, and collapses punctuation so `Logger_ID` and `logger id` match.
 *
 * @param header - Raw header cell
 * @returns Canonical alias key
 */
export function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * @param header - Raw header cell
 * @returns Matching role, or `undefined` for extra columns
 */
export function roleForHeader(header: string): ColumnRole | undefined {
  const key = normalizeHeader(header);
  for (const [role, aliases] of Object.entries(ROLE_ALIASES) as [
    ColumnRole,
    ReadonlySet<string>,
  ][]) {
    if (aliases.has(key)) {
      return role;
    }
  }
  return undefined;
}

/**
 * Classifies a header row as combined, raw, or unusable.
 *
 * Combined requires logger, branch, fridge, time, and temp.
 * Raw requires time and temp and none of the identity headers.
 * A partial identity set (e.g. branch without fridge) is an error — we do not fill gaps.
 *
 * @param headers - First non-empty row of the sheet
 * @returns Column index map, or a reason the file cannot be parsed
 */
export function detectColumns(headers: readonly string[]): DetectColumnsResult {
  const indexes: Partial<Record<ColumnRole, number>> = {};

  for (const [index, header] of headers.entries()) {
    const role = roleForHeader(header);
    if (role === undefined || indexes[role] !== undefined) {
      continue;
    }
    indexes[role] = index;
  }

  if (indexes.time === undefined || indexes.temp === undefined) {
    return { kind: "error", reason: "Missing required Time or Temp column" };
  }

  const identityCount = [indexes.logger, indexes.branch, indexes.fridge].filter(
    (value) => value !== undefined,
  ).length;

  if (identityCount === 0) {
    return { kind: "raw", time: indexes.time, temp: indexes.temp };
  }

  if (
    identityCount === 3 &&
    indexes.logger !== undefined &&
    indexes.branch !== undefined &&
    indexes.fridge !== undefined
  ) {
    return {
      kind: "combined",
      time: indexes.time,
      temp: indexes.temp,
      logger: indexes.logger,
      branch: indexes.branch,
      fridge: indexes.fridge,
    };
  }

  return {
    kind: "error",
    reason:
      "Partial identity columns: a combined file needs Logger, Branch, and Fridge together",
  };
}
