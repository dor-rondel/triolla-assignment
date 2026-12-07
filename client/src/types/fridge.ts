import type { IncidentType } from "./incident";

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
 * @property peakTempC - Highest healthy Celsius in the series, or `null` when none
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

/**
 * Paginated `GET /api/fridges` payload. `total` is the filtered set before the slice.
 */
export type FridgeListResponse = {
  fridges: FridgeSummary[];
  total: number;
  page: number;
  limit: number;
};

/**
 * Optional filters for `GET /api/fridges`. Omitted fields are not sent.
 * `incidentType` means the fridge has at least one episode of that class.
 */
export type FridgeListParams = {
  threshold?: number;
  branch?: string;
  status?: FridgeStatus;
  incidentType?: IncidentType;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};
