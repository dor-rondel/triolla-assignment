/**
 * Classified episode kinds. Mirrors the server incident union.
 */
export type IncidentKind = "gap" | "spike" | "sustained" | "error";

/**
 * One episode on a fridge series from `GET /api/fridges/:key/readings`.
 *
 * @property durationMs - Sample endpoints. A one-sample spike or `ERR` is `0`
 * @property peakTempC - Highest Celsius in a temperature episode; `null` for gap and `ERR`
 */
export type Incident = {
  kind: IncidentKind;
  branch: string;
  fridge: string;
  loggerId: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  peakTempC: number | null;
  readingCount: number;
  threshold: number;
};
