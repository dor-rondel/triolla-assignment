/**
 * Pure logger-entry normalizers (no I/O).
 *
 * Public API is `normalizeEntry` / `normalizeEntries`. Name, logger, timestamp, and temperature
 * helpers stay private — ingest should not pick them apart.
 *
 * Row policy (also in NOTES.md):
 * - Keep: sensor `ERR` / blank / non-numeric temp → accepted entry with `isError: true`.
 * - Reject: missing logger, branch, fridge, or timestamp → `{ ok: false, reason }`.
 * - Never silent: do not drop the rest of the file, and do not invent fridge key `::`.
 */
import type {
  NormalizeBatchResult,
  NormalizeRowResult,
  RawEntry,
  TemperatureUnit,
} from "../types/entry.js";

/** Values at or above freezing-in-°F are treated as Fahrenheit when `unit` is omitted. */
export const FAHRENHEIT_INFERENCE_MIN = 32;

const ISO_TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/;
const DMY_TIMESTAMP =
  /^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Normalizes one raw row. Sensor `ERR` is a successful entry (`isError: true`).
 * Missing logger/branch/fridge/time cannot be placed on a series, so the row is rejected
 * with a reason — not thrown, and not stored under an empty key.
 *
 * @param raw - Unprocessed logger row
 * @returns Accepted canonical entry, or a rejection reason
 */
export function normalizeEntry(raw: RawEntry): NormalizeRowResult {
  try {
    const branch = normalizeName(raw.branch);
    const fridge = normalizeName(raw.fridge);
    const { tempC, isError } = parseTemperature(raw.temperature, raw.unit);

    return {
      ok: true,
      entry: {
        loggerId: normalizeLoggerId(raw.loggerId),
        branch,
        fridge,
        recordedAt: parseTimestamp(raw.recordedAt),
        tempC,
        isError,
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Invalid entry";
    return { ok: false, reason, raw };
  }
}

/**
 * Normalizes a batch: accepted rows are sorted; unplaceable rows are listed in `rejected`.
 * One bad timestamp does not drop the rest of the file.
 *
 * @param rows - Unprocessed logger rows
 * @returns Sorted entries plus per-row rejection reasons
 */
export function normalizeEntries(rows: RawEntry[]): NormalizeBatchResult {
  const entries: NormalizeBatchResult["entries"] = [];
  const rejected: NormalizeBatchResult["rejected"] = [];

  for (const [index, raw] of rows.entries()) {
    const result = normalizeEntry(raw);
    if (result.ok) {
      entries.push(result.entry);
    } else {
      rejected.push({ index, reason: result.reason, raw: result.raw });
    }
  }

  entries.sort((a, b) => {
    const byTime = a.recordedAt.localeCompare(b.recordedAt);
    if (byTime !== 0) {
      return byTime;
    }
    return a.loggerId.localeCompare(b.loggerId);
  });

  return { entries, rejected };
}

/**
 * Title-cases a branch or fridge label after collapsing whitespace.
 *
 * @throws {RangeError} When the label is missing or only whitespace
 */
export function normalizeName(value: string): string {
  const normalized = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(titleCaseToken)
    .join(" ");
  if (normalized.length === 0) {
    throw new RangeError("Missing branch or fridge name");
  }
  return normalized;
}

/**
 * Trims and uppercases a logger id (`tl-0417` → `TL-0417`).
 *
 * @throws {RangeError} When the id is missing or only whitespace
 */
export function normalizeLoggerId(value: string): string {
  const normalized = value.trim().toUpperCase();
  if (normalized.length === 0) {
    throw new RangeError("Missing logger id");
  }
  return normalized;
}

/**
 * Parses ISO `YYYY-MM-DD HH:mm` (optional `T` and seconds) and `DD/MM/YYYY HH:mm`.
 *
 * @throws {RangeError} When the string is not a known format or is not a real calendar time
 */
function parseTimestamp(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new RangeError("Missing timestamp");
  }
  const iso = ISO_TIMESTAMP.exec(trimmed);
  if (iso) {
    return canonicalTimestamp(
      Number(iso[1]),
      Number(iso[2]),
      Number(iso[3]),
      Number(iso[4]),
      Number(iso[5]),
      iso[6] !== undefined ? Number(iso[6]) : 0,
    );
  }

  const dmy = DMY_TIMESTAMP.exec(trimmed);
  if (dmy) {
    return canonicalTimestamp(
      Number(dmy[3]),
      Number(dmy[2]),
      Number(dmy[1]),
      Number(dmy[4]),
      Number(dmy[5]),
      dmy[6] !== undefined ? Number(dmy[6]) : 0,
    );
  }

  throw new RangeError(`Unrecognized timestamp: ${value}`);
}

/**
 * Interprets a logger temperature: `ERR`/blank/non-numeric become errors (not `0`).
 */
function parseTemperature(
  temperature: RawEntry["temperature"],
  unit?: TemperatureUnit,
): { tempC: number | null; isError: boolean } {
  if (temperature === null || temperature === undefined) {
    return { tempC: null, isError: true };
  }

  if (typeof temperature === "string") {
    const trimmed = temperature.trim();
    if (trimmed === "" || /^err$/i.test(trimmed)) {
      return { tempC: null, isError: true };
    }
    const numeric = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(numeric)) {
      return { tempC: null, isError: true };
    }
    return { tempC: toCelsius(numeric, unit), isError: false };
  }

  if (!Number.isFinite(temperature)) {
    return { tempC: null, isError: true };
  }

  return { tempC: toCelsius(temperature, unit), isError: false };
}

/**
 * @param token - One whitespace-separated word
 * @returns First character uppercased; remainder lowercased
 */
function titleCaseToken(token: string): string {
  if (token.length === 0) {
    return token;
  }
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

/**
 * @returns Canonical timestamp if the components form a real UTC calendar time
 */
function canonicalTimestamp(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    throw new RangeError(
      `Invalid timestamp: ${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}:${pad(second)}`,
    );
  }

  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}`;
}

/**
 * @param value - Numeric temperature in C or F
 * @param unit - Optional explicit unit
 * @returns Celsius rounded to one decimal
 */
function toCelsius(value: number, unit?: TemperatureUnit): number {
  const celsius =
    unit === "C"
      ? value
      : unit === "F" || value >= FAHRENHEIT_INFERENCE_MIN
        ? ((value - 32) * 5) / 9
        : value;
  return Math.round(celsius * 10) / 10;
}

/**
 * @param value - Non-negative integer
 * @returns Two-digit zero-padded string
 */
function pad(value: number): string {
  return String(value).padStart(2, "0");
}
