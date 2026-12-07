/**
 * Default Ministry cutoff: classify a breach when `tempC` is above this
 * (exactly 5.0°C is not a breach). Matches the API when `threshold` is omitted.
 */
export const DEFAULT_THRESHOLD = 5;

/**
 * Dashboard “went above” selector. Assumed bakery range; a free numeric input
 * can replace this later if Summer needs values outside 0–10°C.
 */
export const THRESHOLD_SELECTOR_C: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
];

/**
 * Default dashboard window: last 7 days of the seeded history (keep in sync
 * with `SAMPLE_LAST_WEEK_*` in `server/src/util/sample-week.ts`).
 */
export const DEFAULT_LIST_FROM = "2026-12-01";

/** Inclusive end of the default dashboard window (last seeded day). */
export const DEFAULT_LIST_TO = "2026-12-07";

/** First morning in the seeded combined history. */
export const SAMPLE_HISTORY_FROM = "2026-09-08";
