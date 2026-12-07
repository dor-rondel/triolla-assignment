/**
 * Derived fridge incidents. Classification runs at query time; nothing here is stored.
 *
 * @see classifyAnomalies
 */
export type IncidentType = "gap" | "spike" | "sustained" | "error";

/**
 * One classified episode on a fridge series.
 *
 * @property kind - Episode class: `spike` = one high that recovered next sample; `sustained` = consecutive highs or unconfirmed high (not a 30-minute timer); `gap` = missed 15-minute beat; `error` = sensor `ERR`
 * @property startedAt / endedAt - Canonical timestamps of the first and last samples in the episode (gap bounds are the two adjacent readings)
 * @property durationMs - `endedAt - startedAt` (sample endpoints). A one-sample spike or `ERR` is `0`
 * @property peakTempC - Highest Celsius in a temperature episode; `null` for gap and `ERR`
 * @property readingCount - Samples that belong to the episode (two bounding rows for a gap)
 * @property threshold - Celsius cutoff used for this classification call
 */
export type Incident = {
  kind: IncidentType;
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
