import {
  DEFAULT_LIST_FROM,
  DEFAULT_LIST_TO,
  DEFAULT_THRESHOLD,
  THRESHOLD_SELECTOR_C,
} from "../lib/constants";
import type { FridgeListParams, FridgeStatus } from "../types/fridge";
import type { IncidentType } from "../types/incident";

const INCIDENT_TYPES: readonly IncidentType[] = [
  "gap",
  "spike",
  "sustained",
  "error",
];

const FRIDGE_STATUSES: readonly FridgeStatus[] = [
  "critical",
  "warning",
  "info",
  "ok",
];

/**
 * Incident FilterBar pills. Healthy uses `status=ok`; the rest send `incidentType` only.
 */
export const INCIDENT_PILLS: readonly {
  id: string;
  label: string;
  incidentType?: IncidentType;
  status?: "ok";
}[] = [
  { id: "all", label: "All" },
  { id: "sustained", label: "Sustained", incidentType: "sustained" },
  { id: "gap", label: "Gaps", incidentType: "gap" },
  { id: "error", label: "Sensor ERR", incidentType: "error" },
  { id: "spike", label: "Door-open", incidentType: "spike" },
  { id: "ok", label: "Healthy", status: "ok" },
];

/**
 * Reads dashboard filters from the URL. Defaults (`threshold=5`, `page=1`) are omitted
 * from the query string; missing `from`/`to` become the seed last week.
 *
 * @param search - `useSearchParams` value
 * @returns Params for `GET /api/fridges`
 */
export function parseDashboardSearch(
  search: URLSearchParams,
): FridgeListParams {
  const params: FridgeListParams = {};
  const threshold = parseThreshold(search.get("threshold"));
  if (threshold !== undefined && threshold !== DEFAULT_THRESHOLD) {
    params.threshold = threshold;
  }
  const branch = search.get("branch");
  if (branch !== null && branch.length > 0) {
    params.branch = branch;
  }
  const incidentType = search.get("incidentType");
  if (incidentType !== null && isIncidentType(incidentType)) {
    params.incidentType = incidentType;
  }
  const status = search.get("status");
  if (status !== null && isFridgeStatus(status)) {
    params.status = status;
  }
  params.from = parseDateBound(search.get("from")) ?? DEFAULT_LIST_FROM;
  params.to = parseDateBound(search.get("to")) ?? DEFAULT_LIST_TO;
  const page = parsePage(search.get("page"));
  if (page !== 1) {
    params.page = page;
  }
  return params;
}

/**
 * True when a list filter (not threshold or page) is constraining the set.
 *
 * @param params - Parsed dashboard query
 */
export function hasAdditiveListFilter(params: FridgeListParams): boolean {
  return (
    params.branch !== undefined ||
    params.incidentType !== undefined ||
    params.status !== undefined ||
    isCustomDateRange(params)
  );
}

function isCustomDateRange(params: FridgeListParams): boolean {
  if (params.from === undefined && params.to === undefined) {
    return false;
  }
  return params.from !== DEFAULT_LIST_FROM || params.to !== DEFAULT_LIST_TO;
}

/**
 * Writes one filter change. Clears `page` so a new constraint starts at page 1.
 *
 * @param current - Existing search params (not mutated)
 * @param patch - Fields to set; `undefined` deletes that key
 * @returns A new `URLSearchParams`
 */
export function patchDashboardSearch(
  current: URLSearchParams,
  patch: {
    threshold?: number;
    branch?: string;
    incidentType?: IncidentType;
    status?: FridgeStatus;
    from?: string;
    to?: string;
    page?: number;
    clearIncident?: boolean;
    clearBranch?: boolean;
  },
): URLSearchParams {
  const next = new URLSearchParams(current);
  if (patch.threshold !== undefined) {
    if (patch.threshold === DEFAULT_THRESHOLD) {
      next.delete("threshold");
    } else {
      next.set("threshold", String(patch.threshold));
    }
  }
  if (patch.clearBranch === true) {
    next.delete("branch");
  } else if (patch.branch !== undefined) {
    next.set("branch", patch.branch);
  }
  if (patch.clearIncident === true) {
    next.delete("incidentType");
    next.delete("status");
  } else {
    if (patch.incidentType !== undefined) {
      next.set("incidentType", patch.incidentType);
      next.delete("status");
    }
    if (patch.status !== undefined) {
      next.set("status", patch.status);
      next.delete("incidentType");
    }
  }
  if (patch.from !== undefined) {
    if (patch.from.length === 0) {
      next.delete("from");
    } else {
      next.set("from", patch.from);
    }
  }
  if (patch.to !== undefined) {
    if (patch.to.length === 0) {
      next.delete("to");
    } else {
      next.set("to", patch.to);
    }
  }
  if (patch.page !== undefined) {
    if (patch.page <= 1) {
      next.delete("page");
    } else {
      next.set("page", String(patch.page));
    }
  } else if (
    patch.threshold !== undefined ||
    patch.branch !== undefined ||
    patch.incidentType !== undefined ||
    patch.status !== undefined ||
    patch.from !== undefined ||
    patch.to !== undefined ||
    patch.clearIncident === true ||
    patch.clearBranch === true
  ) {
    next.delete("page");
  }
  return next;
}

function parseThreshold(raw: string | null): number | undefined {
  if (raw === null || raw.length === 0) {
    return undefined;
  }
  const value = Number(raw);
  if (
    !Number.isInteger(value) ||
    value < THRESHOLD_SELECTOR_C[0]! ||
    value > THRESHOLD_SELECTOR_C[THRESHOLD_SELECTOR_C.length - 1]!
  ) {
    return undefined;
  }
  return value;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function parseDateBound(raw: string | null): string | undefined {
  if (raw === null || !DATE_ONLY.test(raw)) {
    return undefined;
  }
  return raw;
}

function parsePage(raw: string | null): number {
  if (raw === null || raw.length === 0) {
    return 1;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    return 1;
  }
  return value;
}

function isIncidentType(value: string): value is IncidentType {
  return (INCIDENT_TYPES as readonly string[]).includes(value);
}

function isFridgeStatus(value: string): value is FridgeStatus {
  return (FRIDGE_STATUSES as readonly string[]).includes(value);
}

/**
 * Detail route for a list row. Encodes `branch::fridge`; default threshold stays off the URL.
 *
 * @param fridgeKey - Raw `branch::fridge`
 * @param threshold - Omitted when using the API default
 */
export function fridgeDetailPath(
  fridgeKey: string,
  threshold?: number,
): string {
  const path = `/fridges/${encodeURIComponent(fridgeKey)}`;
  if (threshold === undefined || threshold === DEFAULT_THRESHOLD) {
    return path;
  }
  return `${path}?threshold=${String(threshold)}`;
}
