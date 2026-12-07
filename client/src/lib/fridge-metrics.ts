import type { Incident, IncidentType } from "../types/incident";
import type { StoredReading } from "../types/reading";

const KIND_ORDER: readonly IncidentType[] = [
  "sustained",
  "gap",
  "error",
  "spike",
];

/**
 * Highest healthy Celsius in the window. Skips `ERR` / `null` so peak is never `0`.
 *
 * @param readings - Series for the current `from` / `to`
 * @returns Peak, or `null` when every sample is unusable
 */
export function peakTempC(readings: readonly StoredReading[]): number | null {
  let peak: number | null = null;
  for (const row of readings) {
    if (row.tempC === null || row.isError) {
      continue;
    }
    if (peak === null || row.tempC > peak) {
      peak = row.tempC;
    }
  }
  return peak;
}

/**
 * Most recent sample in the window (already chronological from the API).
 *
 * @param readings - Series for the current window
 * @returns Last row, or `undefined` when the window is empty
 */
export function latestReading(
  readings: readonly StoredReading[],
): StoredReading | undefined {
  if (readings.length === 0) {
    return undefined;
  }
  return readings[readings.length - 1];
}

/**
 * Longest sustained episode in the current classification.
 *
 * @param incidents - Episodes for this window and threshold
 * @returns Max `durationMs`, or `null` when there is no sustained breach
 */
export function worstSustainedDurationMs(
  incidents: readonly Incident[],
): number | null {
  let worst: number | null = null;
  for (const incident of incidents) {
    if (incident.kind !== "sustained") {
      continue;
    }
    if (worst === null || incident.durationMs > worst) {
      worst = incident.durationMs;
    }
  }
  return worst;
}

/**
 * Triage order: sustained, gaps, `ERR`, door-open, then start time.
 *
 * @param incidents - Window episodes (not mutated)
 * @returns A new array
 */
export function sortIncidentsForReview(
  incidents: readonly Incident[],
): Incident[] {
  return [...incidents].sort((a, b) => {
    const byKind = KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
    if (byKind !== 0) {
      return byKind;
    }
    return a.startedAt.localeCompare(b.startedAt);
  });
}

/**
 * Chart row. `tempC` is `null` on `ERR` so the line breaks instead of plotting `0`.
 */
export type ChartPoint = {
  recordedAt: string;
  tempC: number | null;
  isError: boolean;
};

/**
 * Maps stored readings for Recharts. Error samples stay in the series as gaps.
 *
 * @param readings - Window series
 */
export function toChartPoints(
  readings: readonly StoredReading[],
): ChartPoint[] {
  return readings.map((row) => ({
    recordedAt: row.recordedAt,
    tempC: row.isError ? null : row.tempC,
    isError: row.isError,
  }));
}
