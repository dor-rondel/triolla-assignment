/**
 * Flattened incident list across fridges (query-time classification).
 */
import type { Database } from "better-sqlite3";
import type { Incident, IncidentType } from "../types/incident.js";
import { DEFAULT_THRESHOLD } from "../util/constants.js";
import { normalizeName } from "../util/normalize.js";
import { classifyAllFridges } from "./fridge-query-service.js";

/**
 * Filters for {@link listIncidents}.
 */
export type IncidentListFilters = {
  threshold?: number;
  incidentType?: IncidentType;
  branch?: string;
};

/**
 * @param db - Open database
 * @param filters - Optional threshold, incidentType, branch
 * @returns Incidents sorted by start time
 */
export function listIncidents(
  db: Database,
  filters: IncidentListFilters = {},
): Incident[] {
  const threshold = filters.threshold ?? DEFAULT_THRESHOLD;
  const branchFilter =
    filters.branch !== undefined ? normalizeName(filters.branch) : undefined;
  return classifyAllFridges(db, threshold)
    .filter((incident) => {
      if (branchFilter !== undefined && incident.branch !== branchFilter) {
        return false;
      }
      if (
        filters.incidentType !== undefined &&
        incident.kind !== filters.incidentType
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const byStart = a.startedAt.localeCompare(b.startedAt);
      if (byStart !== 0) {
        return byStart;
      }
      return a.endedAt.localeCompare(b.endedAt);
    });
}
