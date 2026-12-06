/**
 * Temperature unit as supplied by a logger file or a manual override.
 * When omitted, normalization infers Fahrenheit vs Celsius from magnitude.
 */
export type TemperatureUnit = "C" | "F";

/**
 * One logger row before normalization (strings as they appear in a file).
 *
 * @property temperature - Numeric value, `ERR`, blank, or already-parsed number
 * @property unit - Optional override; skip the ≥32 °F heuristic when set
 */
export type RawEntry = {
  loggerId: string;
  branch: string;
  fridge: string;
  recordedAt: string;
  temperature: string | number | null | undefined;
  unit?: TemperatureUnit;
};

/**
 * Canonical logger entry (one timestamped sample for a fridge).
 * Grouping identity is `fridgeKey(branch, fridge)` — not stored here, so it cannot drift.
 *
 * @property recordedAt - Naive local timestamp `YYYY-MM-DDTHH:mm:ss` (sortable)
 * @property tempC - Celsius to one decimal, or `null` when {@link isError} is true
 * @property isError - Sensor `ERR`, blank, or non-numeric — never coerced to `0`
 */
export type NormalizedEntry = {
  loggerId: string;
  branch: string;
  fridge: string;
  recordedAt: string;
  tempC: number | null;
  isError: boolean;
};

/**
 * A {@link NormalizedEntry} as stored, including the upload it came from.
 * `sourceFile` is batch metadata — normalization does not know the filename.
 *
 * @property sourceFile - Original filename, or `""` when the caller has none
 */
export type StoredReading = NormalizedEntry & {
  sourceFile: string;
};

/**
 * Outcome of normalizing one row.
 * - `ok: true` includes sensor `ERR` (`entry.isError`) — keep the row.
 * - `ok: false` is unplaceable identity/time — reject with a reason, never store, never throw the batch.
 */
export type NormalizeRowResult =
  | { ok: true; entry: NormalizedEntry }
  | { ok: false; reason: string; raw: RawEntry };

/**
 * A raw row that could not be placed on a fridge timeline.
 */
export type RejectedEntry = {
  index: number;
  reason: string;
  raw: RawEntry;
};

/**
 * Batch normalize outcome: accepted entries are sorted; rejected rows keep their source index.
 */
export type NormalizeBatchResult = {
  entries: NormalizedEntry[];
  rejected: RejectedEntry[];
};
