/**
 * Pure anomaly classification (no I/O, no persistence).
 *
 * Callers pass one fridge series. Incidents are return values only.
 * Breach rule: `tempC > threshold` (exactly `5.0` at the default cutoff is not a breach).
 *
 * **Sustained** means a warming episode: two or more consecutive in-interval samples above
 * threshold, or a single high that did not recover on the next in-interval healthy sample
 * (series edge, `ERR` neighbor, or gap). It is not “warm for ≥30 minutes.”
 *
 * **Gap** means the logger skipped a beat: adjacent timestamps farther than
 * {@link EXPECTED_INTERVAL_MS} (15 min), except the overnight quiet between the
 * last evening sample (~21:45) and the next 06:00. A 30-minute jump is a gap,
 * not a sustained breach.
 */
import type { NormalizedEntry } from "../types/entry.js";
import type { Incident, IncidentType } from "../types/incident.js";
import { DEFAULT_THRESHOLD, EXPECTED_INTERVAL_MS } from "./constants.js";

const CANONICAL_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

/** Optional overrides for {@link classifyAnomalies}. */
export type ClassifyAnomaliesOptions = {
  /** Celsius cutoff; defaults to {@link DEFAULT_THRESHOLD} */
  threshold?: number;
};

/**
 * Classifies reporting gaps, sensor `ERR` runs, door-open spikes, and sustained warming.
 *
 * @param entries - Readings for a single fridge (already normalized)
 * @param options - Optional `threshold` (default `5`)
 * @returns Incidents ordered by start time, then end time, then kind
 */
export function classifyAnomalies(
  entries: readonly NormalizedEntry[],
  options: ClassifyAnomaliesOptions = {},
): Incident[] {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  if (entries.length === 0) {
    return [];
  }

  const { series, times } = sortedSeries(entries);
  return [
    ...collectGaps(series, times, threshold),
    ...collectErrorIncidents(series, times, threshold),
    ...collectTemperatureIncidents(series, times, threshold),
  ].sort(compareIncidents);
}

/**
 * Chronological copy plus UTC millisecond timestamps for interval math.
 */
function sortedSeries(entries: readonly NormalizedEntry[]): {
  series: NormalizedEntry[];
  times: number[];
} {
  const series = [...entries].sort((a, b) => {
    const byTime = a.recordedAt.localeCompare(b.recordedAt);
    if (byTime !== 0) {
      return byTime;
    }
    return a.loggerId.localeCompare(b.loggerId);
  });
  return {
    series,
    times: series.map((entry) => timestampMs(entry.recordedAt)),
  };
}

/**
 * Adjacent samples farther than the expected 15-minute cadence.
 */
function collectGaps(
  series: readonly NormalizedEntry[],
  times: readonly number[],
  threshold: number,
): Incident[] {
  const incidents: Incident[] = [];
  for (let i = 1; i < series.length; i += 1) {
    const deltaMs = times[i]! - times[i - 1]!;
    if (
      deltaMs > EXPECTED_INTERVAL_MS &&
      !isOvernightShutdown(
        series[i - 1]!.recordedAt,
        series[i]!.recordedAt,
        deltaMs,
      )
    ) {
      incidents.push(incident("gap", series, i - 1, i, times, threshold, null));
    }
  }
  return incidents;
}

/**
 * Consecutive in-interval `ERR` rows, collapsed to one incident per streak.
 */
function collectErrorIncidents(
  series: readonly NormalizedEntry[],
  times: readonly number[],
  threshold: number,
): Incident[] {
  return collectRuns(series, times, (entry) => entry.isError).map(
    ({ start, end }) =>
      incident("error", series, start, end, times, threshold, null),
  );
}

/**
 * Above-threshold streaks: confirmed single-sample recovery is a spike; otherwise sustained.
 */
function collectTemperatureIncidents(
  series: readonly NormalizedEntry[],
  times: readonly number[],
  threshold: number,
): Incident[] {
  return collectRuns(series, times, (entry) => isBreach(entry, threshold)).map(
    ({ start, end }) => {
      const kind: IncidentType = isSpike(series, times, start, end, threshold)
        ? "spike"
        : "sustained";
      return incident(
        kind,
        series,
        start,
        end,
        times,
        threshold,
        peakTemp(series, start, end),
      );
    },
  );
}

type IndexRange = { start: number; end: number };

/**
 * Maximal in-interval streaks where `belongs` is true. A gap or a row that fails `belongs` breaks the streak.
 */
function collectRuns(
  series: readonly NormalizedEntry[],
  times: readonly number[],
  belongs: (entry: NormalizedEntry) => boolean,
): IndexRange[] {
  const runs: IndexRange[] = [];
  let index = 0;
  while (index < series.length) {
    if (!belongs(series[index]!)) {
      index += 1;
      continue;
    }
    const end = runEnd(series, times, index, belongs);
    runs.push({ start: index, end });
    index = end + 1;
  }
  return runs;
}

/**
 * Last index of a same-kind streak that stays within the expected interval.
 */
function runEnd(
  series: readonly NormalizedEntry[],
  times: readonly number[],
  start: number,
  belongs: (entry: NormalizedEntry) => boolean,
): number {
  let end = start;
  while (
    end + 1 < series.length &&
    belongs(series[end + 1]!) &&
    times[end + 1]! - times[end]! <= EXPECTED_INTERVAL_MS
  ) {
    end += 1;
  }
  return end;
}

/**
 * Single above-threshold sample with neighbors that recovered in-interval and stayed at or below cutoff.
 */
function isSpike(
  series: readonly NormalizedEntry[],
  times: readonly number[],
  start: number,
  end: number,
  threshold: number,
): boolean {
  if (start !== end) {
    return false;
  }
  const prev = start - 1;
  const next = end + 1;
  if (prev < 0 || next >= series.length) {
    return false;
  }
  if (
    !isOkAtOrBelow(series[prev]!, threshold) ||
    !isOkAtOrBelow(series[next]!, threshold)
  ) {
    return false;
  }
  return (
    times[start]! - times[prev]! <= EXPECTED_INTERVAL_MS &&
    times[next]! - times[end]! <= EXPECTED_INTERVAL_MS
  );
}

function isBreach(entry: NormalizedEntry, threshold: number): boolean {
  return !entry.isError && entry.tempC !== null && entry.tempC > threshold;
}

function isOkAtOrBelow(entry: NormalizedEntry, threshold: number): boolean {
  return !entry.isError && entry.tempC !== null && entry.tempC <= threshold;
}

function peakTemp(
  series: readonly NormalizedEntry[],
  start: number,
  end: number,
): number | null {
  let peak: number | null = null;
  for (let i = start; i <= end; i += 1) {
    const temp = series[i]!.tempC;
    if (temp === null) {
      continue;
    }
    if (peak === null || temp > peak) {
      peak = temp;
    }
  }
  return peak;
}

function incident(
  kind: IncidentType,
  series: readonly NormalizedEntry[],
  start: number,
  end: number,
  times: readonly number[],
  threshold: number,
  peakTempC: number | null,
): Incident {
  const first = series[start]!;
  const last = series[end]!;
  return {
    kind,
    branch: first.branch,
    fridge: first.fridge,
    loggerId: first.loggerId,
    startedAt: first.recordedAt,
    endedAt: last.recordedAt,
    durationMs: times[end]! - times[start]!,
    peakTempC,
    readingCount: end - start + 1,
    threshold,
  };
}

function compareIncidents(a: Incident, b: Incident): number {
  const byStart = a.startedAt.localeCompare(b.startedAt);
  if (byStart !== 0) {
    return byStart;
  }
  const byEnd = a.endedAt.localeCompare(b.endedAt);
  if (byEnd !== 0) {
    return byEnd;
  }
  return a.kind.localeCompare(b.kind);
}

const OVERNIGHT_MIN_MS = 6 * 60 * 60 * 1000;
const OVERNIGHT_MAX_MS = 14 * 60 * 60 * 1000;
const EVENING_CUTOFF_MIN = 21 * 60;
const MORNING_RESUME_MIN = 6 * 60 + 15;

/**
 * True when the jump is the bakery overnight pause (evening last sample → next 06:00),
 * not a missing daytime interval.
 *
 * @param prevAt - Canonical `YYYY-MM-DDTHH:mm:ss`
 * @param nextAt - Canonical timestamp of the following sample
 * @param deltaMs - `next - prev` in milliseconds
 */
function isOvernightShutdown(
  prevAt: string,
  nextAt: string,
  deltaMs: number,
): boolean {
  if (deltaMs < OVERNIGHT_MIN_MS || deltaMs > OVERNIGHT_MAX_MS) {
    return false;
  }
  const prevMin = clockMinutes(prevAt);
  const nextMin = clockMinutes(nextAt);
  return prevMin >= EVENING_CUTOFF_MIN && nextMin <= MORNING_RESUME_MIN;
}

function clockMinutes(recordedAt: string): number {
  return (
    Number(recordedAt.slice(11, 13)) * 60 + Number(recordedAt.slice(14, 16))
  );
}

/**
 * Interprets a canonical naive timestamp as UTC milliseconds so local timezone cannot change deltas.
 *
 * @throws {RangeError} When `recordedAt` is not `YYYY-MM-DDTHH:mm:ss`
 */
function timestampMs(recordedAt: string): number {
  const match = CANONICAL_TIMESTAMP.exec(recordedAt);
  if (!match) {
    throw new RangeError(`Unrecognized canonical timestamp: ${recordedAt}`);
  }
  return Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6]),
  );
}
