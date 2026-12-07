import { THRESHOLD_SELECTOR_C } from "./constants";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a Celsius cutoff from the URL. Must be an integer on the selector list.
 *
 * @param raw - `threshold` query value
 * @returns Parsed cutoff, or `undefined` when missing or invalid
 */
export function parseThreshold(raw: string | null): number | undefined {
  if (raw === null || raw.length === 0) {
    return undefined;
  }
  const value = Number(raw);
  if (
    !Number.isInteger(value) ||
    value < THRESHOLD_SELECTOR_C[0]! ||
    value > THRESHOLD_SELECTOR_C[THRESHOLD_SELECTOR_C.length - 1]!
  ) {
    return undefined;
  }
  return value;
}

/**
 * Parses a date-only bound (`YYYY-MM-DD`).
 *
 * @param raw - `from` or `to` query value
 * @returns The date string, or `undefined` when missing or invalid
 */
export function parseDateBound(raw: string | null): string | undefined {
  if (raw === null || !DATE_ONLY.test(raw)) {
    return undefined;
  }
  return raw;
}
