/**
 * Triage rank derived from the worst incident on a fridge.
 * Matches `GET /api/fridges` `status`.
 */
export type FridgeStatus = "critical" | "warning" | "info" | "ok";

/**
 * One fridge on `GET /api/fridges`.
 *
 * @property fridgeKey - `branch::fridge` (encode in URLs)
 * @property latestTempC - Celsius, or `null` when the latest sample is `ERR` / missing
 */
export type FridgeSummary = {
  fridgeKey: string;
  branch: string;
  fridge: string;
  status: FridgeStatus;
  latestTempC: number | null;
  latestRecordedAt: string | null;
  readingCount: number;
  sustainedCount: number;
  gapCount: number;
  errorCount: number;
  spikeCount: number;
};

/**
 * Current list payload. `page` / `total` arrive with the list-paging API change.
 */
export type FridgeListResponse = {
  fridges: FridgeSummary[];
};

/**
 * Optional filters for `GET /api/fridges`. Omitted fields are not sent.
 */
export type FridgeListParams = {
  threshold?: number;
  branch?: string;
  status?: FridgeStatus;
};
