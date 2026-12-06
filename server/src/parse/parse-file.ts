/**
 * Spreadsheet bytes → combined or raw rows. No database, no normalization.
 * CSV and Excel share one SheetJS path so column aliases stay identical.
 */
import path from "node:path";
import * as XLSX from "xlsx";
import type { RawEntry } from "../types/entry.js";
import {
  combinedReadingRowSchema,
  rawReadingRowSchema,
  zodRowReason,
} from "./zod-schemas.js";
import {
  detectColumns,
  type CombinedColumnMap,
  type RawColumnMap,
} from "./detect-columns.js";

const ALLOWED_EXTENSIONS = new Set([".csv", ".xlsx", ".xls"]);

/** A data row the parser could not map (identity/time missing). */
export type SkippedParseRow = {
  index: number;
  reason: string;
};

/**
 * Raw logger dump row. Identity is supplied later by the upload picker, not here.
 */
export type ParsedRawRow = {
  recordedAt: string;
  temperature: string | number | null;
};

/**
 * Successful parse. Combined rows are {@link RawEntry}; raw rows have no branch/fridge.
 */
export type ParseFileSuccess =
  | {
      ok: true;
      kind: "combined";
      rows: RawEntry[];
      skipped: SkippedParseRow[];
    }
  | {
      ok: true;
      kind: "raw";
      rows: ParsedRawRow[];
      skipped: SkippedParseRow[];
    };

/** Whole-file failure: unsupported type, unreadable bytes, or unusable headers. */
export type ParseFileFailure = {
  ok: false;
  reason: string;
};

export type ParseFileResult = ParseFileSuccess | ParseFileFailure;

type Cell = string | number | boolean | Date | null | undefined;

/**
 * Reads a `.csv`, `.xlsx`, or `.xls` buffer using SheetJS (first sheet).
 * Combined vs raw comes from headers only — a raw file never receives guessed identity.
 *
 * @param buffer - File bytes
 * @param originalFilename - Used for the extension check, not for branch/logger guesses
 * @returns Mapped rows plus per-row skips, or a file-level reason
 */
export function parseFile(
  buffer: Buffer,
  originalFilename: string,
): ParseFileResult {
  const extension = path.extname(originalFilename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return {
      ok: false,
      reason: `Unsupported file type: ${extension || "(none)"}`,
    };
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = readWorkbook(buffer, extension);
  } catch {
    return { ok: false, reason: "Could not read spreadsheet" };
  }

  const sheetName = workbook.SheetNames[0];
  if (sheetName === undefined) {
    return { ok: false, reason: "File has no sheets" };
  }

  const sheet = workbook.Sheets[sheetName];
  if (sheet === undefined) {
    return { ok: false, reason: "File has no sheets" };
  }

  const grid = XLSX.utils.sheet_to_json<Cell[]>(sheet, {
    header: 1,
    raw: true,
    defval: "",
    blankrows: false,
    dateNF: "yyyy-mm-dd hh:mm",
  });

  const headerIndex = grid.findIndex((row) => !isEmptyRow(row));
  if (headerIndex === -1) {
    return { ok: false, reason: "File has no header row" };
  }

  const headerRow = grid[headerIndex] ?? [];
  const headers = headerRow.map((cell) => cellText(cell));
  const columns = detectColumns(headers);
  if (columns.kind === "error") {
    return { ok: false, reason: columns.reason };
  }

  const dataRows = grid.slice(headerIndex + 1);
  if (columns.kind === "combined") {
    return parseCombinedRows(dataRows, columns);
  }
  return parseRawRows(dataRows, columns);
}

/**
 * CSV must stay raw strings so `2026-09-14 06:00` is not formatted as `9/14/26`.
 * Excel uses the same SheetJS reader with a date format for true date cells.
 *
 * @param buffer - File bytes
 * @param extension - Lowercase `.csv` / `.xlsx` / `.xls`
 * @returns Workbook whose first sheet is the file
 */
function readWorkbook(buffer: Buffer, extension: string): XLSX.WorkBook {
  if (extension === ".csv") {
    return XLSX.read(buffer.toString("utf8"), {
      type: "string",
      raw: true,
      cellDates: false,
    });
  }
  return XLSX.read(buffer, {
    type: "buffer",
    raw: false,
    cellDates: true,
    dateNF: "yyyy-mm-dd hh:mm",
  });
}

/**
 * @param dataRows - Rows after the header
 * @param columns - Combined column indexes
 * @returns Combined {@link RawEntry} list plus skips
 */
function parseCombinedRows(
  dataRows: readonly Cell[][],
  columns: CombinedColumnMap,
): ParseFileSuccess {
  const rows: RawEntry[] = [];
  const skipped: SkippedParseRow[] = [];

  for (const [index, row] of dataRows.entries()) {
    if (isEmptyRow(row)) {
      continue;
    }
    const parsed = combinedReadingRowSchema.safeParse({
      loggerId: cellText(row[columns.logger]),
      branch: cellText(row[columns.branch]),
      fridge: cellText(row[columns.fridge]),
      recordedAt: cellText(row[columns.time]),
      temperature: temperatureCell(row[columns.temp]),
    });
    if (!parsed.success) {
      skipped.push({ index, reason: zodRowReason(parsed.error) });
      continue;
    }
    rows.push({
      loggerId: parsed.data.loggerId,
      branch: parsed.data.branch,
      fridge: parsed.data.fridge,
      recordedAt: parsed.data.recordedAt,
      temperature: parsed.data.temperature,
    });
  }

  return { ok: true, kind: "combined", rows, skipped };
}

/**
 * @param dataRows - Rows after the header
 * @param columns - Raw column indexes
 * @returns Time/temp rows plus skips
 */
function parseRawRows(
  dataRows: readonly Cell[][],
  columns: RawColumnMap,
): ParseFileSuccess {
  const rows: ParsedRawRow[] = [];
  const skipped: SkippedParseRow[] = [];

  for (const [index, row] of dataRows.entries()) {
    if (isEmptyRow(row)) {
      continue;
    }
    const parsed = rawReadingRowSchema.safeParse({
      recordedAt: cellText(row[columns.time]),
      temperature: temperatureCell(row[columns.temp]),
    });
    if (!parsed.success) {
      skipped.push({ index, reason: zodRowReason(parsed.error) });
      continue;
    }
    rows.push({
      recordedAt: parsed.data.recordedAt,
      temperature: parsed.data.temperature,
    });
  }

  return { ok: true, kind: "raw", rows, skipped };
}

/**
 * @param row - Spreadsheet row
 * @returns True when every cell is blank
 */
function isEmptyRow(row: readonly Cell[] | undefined): boolean {
  if (row === undefined || row.length === 0) {
    return true;
  }
  return row.every((cell) => cellText(cell).length === 0);
}

/**
 * Formats a cell as text for header matching and timestamps.
 * Dates are not interpreted as Excel serials — SheetJS already formatted them.
 *
 * @param cell - SheetJS cell value
 * @returns Trimmed string
 */
function cellText(cell: Cell): string {
  if (cell === null || cell === undefined) {
    return "";
  }
  if (typeof cell === "string") {
    return cell.trim();
  }
  if (typeof cell === "number" && Number.isFinite(cell)) {
    return String(cell);
  }
  if (typeof cell === "boolean") {
    return cell ? "true" : "false";
  }
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    return formatNaiveDate(cell);
  }
  return String(cell).trim();
}

/**
 * Keeps numeric temps as numbers so `38.3` is not string-coerced before normalize.
 *
 * @param cell - Temperature cell
 * @returns Number, trimmed string, or `null` when blank
 */
function temperatureCell(cell: Cell): string | number | null {
  if (cell === null || cell === undefined) {
    return null;
  }
  if (typeof cell === "number") {
    return Number.isFinite(cell) ? cell : null;
  }
  const text = cellText(cell);
  return text.length === 0 ? null : text;
}

/**
 * @param date - Date SheetJS produced despite `cellDates: false`
 * @returns `YYYY-MM-DD HH:mm` (UTC components; files are naive local times)
 */
function formatNaiveDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute}`;
}
