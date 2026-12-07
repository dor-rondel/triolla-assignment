/**
 * Fridge list and detail: classify stored readings at query time.
 */
import type { Database } from "better-sqlite3";
import {
  getReadingsByFridge,
  listFridges,
} from "../db/repositories/readings-repo.js";
import type { StoredReading } from "../types/entry.js";
import type { FridgeStatus, FridgeSummary } from "../types/fridge.js";
import type { Incident, IncidentType } from "../types/incident.js";
import { classifyAnomalies } from "../util/anomalies.js";
import { DEFAULT_THRESHOLD } from "../util/constants.js";
import { fridgeKey } from "../util/fridge-key.js";
import { normalizeName } from "../util/normalize.js";

const STATUS_ORDER: readonly FridgeStatus[] = [
  "critical",
  "warning",
  "info",
  "ok",
];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;

/**
 * Filters for {@link listFridgeSummaries}.
 * All provided fields AND. `incidentType` means that incident count is greater than zero.
 */
export type FridgeListFilters = {
  threshold?: number;
  branch?: string;
  status?: FridgeStatus;
  incidentType?: IncidentType;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

/**
 * Paginated dashboard list. `total` is the filtered set before the page slice.
 */
export type FridgeListResult = {
  fridges: FridgeSummary[];
  total: number;
  page: number;
  limit: number;
};

/**
 * Filters for {@link getFridgeReadings}.
 */
export type FridgeReadingsFilters = {
  threshold?: number;
  from?: string;
  to?: string;
};

/**
 * Detail payload for one fridge.
 */
export type FridgeReadingsResult = {
  fridgeKey: string;
  branch: string;
  fridge: string;
  status: FridgeStatus;
  readings: StoredReading[];
  incidents: Incident[];
};

/**
 * Lists fridges with derived status, worst-first, then a page slice.
 * Optional `from` / `to` bound the series before classification so Healthy
 * means “clean in this window,” not “never in the whole history.”
 * Incident kind pills require `peakTempC > threshold`. Healthy (`status=ok`)
 * ignores that cutoff — cool units with no incidents still match. All includes
 * those healthy fridges as well.
 *
 * @param db - Open database
 * @param filters - Optional threshold, branch, status, incidentType, from, to, page, limit
 * @returns Filtered summaries plus `total` before paging
 */
export function listFridgeSummaries(
  db: Database,
  filters: FridgeListFilters = {},
): FridgeListResult {
  const threshold = filters.threshold ?? DEFAULT_THRESHOLD;
  const page = filters.page ?? DEFAULT_PAGE;
  const limit = filters.limit ?? DEFAULT_LIMIT;
  const branchFilter =
    filters.branch !== undefined ? normalizeName(filters.branch) : undefined;

  const summaries: FridgeSummary[] = [];
  for (const fridge of listFridges(db)) {
    if (branchFilter !== undefined && fridge.branch !== branchFilter) {
      continue;
    }
    const readings = filterReadingsByTime(
      getReadingsByFridge(db, fridge.branch, fridge.fridge),
      filters.from,
      filters.to,
    );
    if (readings.length === 0) {
      continue;
    }
    const classified = classifyFridge(readings, threshold);
    const peakTempC = peakReadingTempC(readings);
    if (filters.status !== undefined && classified.status !== filters.status) {
      continue;
    }
    if (
      filters.incidentType !== undefined &&
      classified.counts[filters.incidentType] === 0
    ) {
      continue;
    }
    if (
      !matchesThresholdListFilter(
        peakTempC,
        threshold,
        classified.status,
        filters,
      )
    ) {
      continue;
    }
    summaries.push({
      fridgeKey: fridgeKey(fridge.branch, fridge.fridge),
      branch: fridge.branch,
      fridge: fridge.fridge,
      status: classified.status,
      latestTempC: classified.latest?.tempC ?? null,
      latestRecordedAt: classified.latest?.recordedAt ?? null,
      peakTempC,
      readingCount: readings.length,
      sustainedCount: classified.counts.sustained,
      gapCount: classified.counts.gap,
      errorCount: classified.counts.error,
      spikeCount: classified.counts.spike,
    });
  }

  summaries.sort((a, b) => {
    const byStatus =
      STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
    if (byStatus !== 0) {
      return byStatus;
    }
    const byBranch = a.branch.localeCompare(b.branch);
    if (byBranch !== 0) {
      return byBranch;
    }
    return a.fridge.localeCompare(b.fridge);
  });

  const start = (page - 1) * limit;
  return {
    fridges: summaries.slice(start, start + limit),
    total: summaries.length,
    page,
    limit,
  };
}

/**
 * Readings and incidents for one fridge.
 *
 * @param db - Open database
 * @param branch - Canonical or raw branch
 * @param fridge - Canonical or raw fridge
 * @param filters - Threshold and optional time window
 * @returns Detail, or `undefined` when that fridge has no rows
 */
export function getFridgeReadings(
  db: Database,
  branch: string,
  fridge: string,
  filters: FridgeReadingsFilters = {},
): FridgeReadingsResult | undefined {
  const canonicalBranch = normalizeName(branch);
  const canonicalFridge = normalizeName(fridge);
  const threshold = filters.threshold ?? DEFAULT_THRESHOLD;
  let readings = getReadingsByFridge(db, canonicalBranch, canonicalFridge);
  if (readings.length === 0) {
    return undefined;
  }
  readings = filterReadingsByTime(readings, filters.from, filters.to);
  const classified = classifyFridge(readings, threshold);
  return {
    fridgeKey: fridgeKey(canonicalBranch, canonicalFridge),
    branch: canonicalBranch,
    fridge: canonicalFridge,
    status: classified.status,
    readings,
    incidents: classified.incidents,
  };
}

/**
 * Classifies every stored fridge. Used by the incidents list.
 *
 * @param db - Open database
 * @param threshold - Celsius cutoff
 * @returns Incidents in fridge-list order (not globally sorted)
 */
export function classifyAllFridges(
  db: Database,
  threshold: number,
): Incident[] {
  const incidents: Incident[] = [];
  for (const fridge of listFridges(db)) {
    const readings = getReadingsByFridge(db, fridge.branch, fridge.fridge);
    incidents.push(...classifyAnomalies(readings, { threshold }));
  }
  return incidents;
}

/**
 * Healthy ignores the “too warm above” cutoff. Kind pills still require a
 * peak above threshold. All is too-warm units plus healthy ones.
 *
 * @param peakTempC - Highest healthy sample, or `null` when none
 * @param threshold - Celsius cutoff
 * @param status - Worst status for this window
 * @param filters - List query
 */
function matchesThresholdListFilter(
  peakTempC: number | null,
  threshold: number,
  status: FridgeStatus,
  filters: FridgeListFilters,
): boolean {
  if (filters.status === "ok") {
    return true;
  }
  const tooWarm = wentAboveThreshold(peakTempC, threshold);
  if (filters.incidentType !== undefined) {
    return tooWarm;
  }
  return tooWarm || status === "ok";
}

/**
 * Same rule as a breach: exactly `threshold` is not too warm.
 *
 * @param peakTempC - Highest healthy sample, or `null` when none
 * @param threshold - Celsius cutoff
 */
function wentAboveThreshold(
  peakTempC: number | null,
  threshold: number,
): boolean {
  return peakTempC !== null && peakTempC > threshold;
}

/**
 * Highest non-error Celsius in the series.
 *
 * @param readings - Stored samples for one fridge
 * @returns Peak, or `null` when every sample is `ERR` / missing
 */
function peakReadingTempC(readings: readonly StoredReading[]): number | null {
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

function classifyFridge(
  readings: readonly StoredReading[],
  threshold: number,
): {
  incidents: Incident[];
  status: FridgeStatus;
  counts: Record<IncidentType, number>;
  latest: StoredReading | undefined;
} {
  const incidents = classifyAnomalies(readings, { threshold });
  const counts: Record<IncidentType, number> = {
    gap: 0,
    spike: 0,
    sustained: 0,
    error: 0,
  };
  for (const incident of incidents) {
    counts[incident.kind] += 1;
  }
  return {
    incidents,
    status: statusFromCounts(counts),
    counts,
    latest: readings.length === 0 ? undefined : readings[readings.length - 1],
  };
}

/**
 * @param counts - Per-kind incident totals
 * @returns Worst status on the fridge
 */
export function statusFromCounts(
  counts: Pick<
    Record<IncidentType, number>,
    "sustained" | "gap" | "error" | "spike"
  >,
): FridgeStatus {
  if (counts.sustained > 0) {
    return "critical";
  }
  if (counts.gap > 0 || counts.error > 0) {
    return "warning";
  }
  if (counts.spike > 0) {
    return "info";
  }
  return "ok";
}

function filterReadingsByTime(
  readings: readonly StoredReading[],
  from: string | undefined,
  to: string | undefined,
): StoredReading[] {
  const fromBound = from === undefined ? undefined : expandBound(from, false);
  const toBound = to === undefined ? undefined : expandBound(to, true);
  return readings.filter((row) => {
    if (fromBound !== undefined && row.recordedAt < fromBound) {
      return false;
    }
    if (toBound !== undefined && row.recordedAt > toBound) {
      return false;
    }
    return true;
  });
}

function expandBound(value: string, endOfDay: boolean): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return endOfDay ? `${value}T23:59:59` : `${value}T00:00:00`;
  }
  return value.replace(" ", "T");
}
