/**
 * Fridge list/detail shapes for query APIs.
 */

/** Triage rank derived from the worst incident on a fridge. */
export type FridgeStatus = "critical" | "warning" | "info" | "ok";

/**
 * One fridge on the dashboard list.
 *
 * @property fridgeKey - `branch::fridge` (encode in URLs)
 * @property status - sustained → critical; gap/ERR → warning; spike → info
 * @property peakTempC - Highest healthy Celsius in the series; `null` if none
 */
export type FridgeSummary = {
  fridgeKey: string;
  branch: string;
  fridge: string;
  status: FridgeStatus;
  latestTempC: number | null;
  latestRecordedAt: string | null;
  peakTempC: number | null;
  readingCount: number;
  sustainedCount: number;
  gapCount: number;
  errorCount: number;
  spikeCount: number;
};
