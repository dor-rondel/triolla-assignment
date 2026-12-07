import {
  DEFAULT_LIST_FROM,
  DEFAULT_LIST_TO,
  DEFAULT_THRESHOLD,
  SAMPLE_HISTORY_FROM,
} from "../lib/constants";
import { parseDateBound, parseThreshold } from "../lib/search-params";
import type { FridgeReadingsParams } from "../types/fridge-detail";

/**
 * Preset `from` / `to` chips for the temperature chart. Dates match the seed calendar.
 */
export const WEEK_CHIPS: readonly {
  id: string;
  label: string;
  from: string;
  to: string;
}[] = [
  {
    id: "review-week",
    label: "1–7 Dec",
    from: DEFAULT_LIST_FROM,
    to: DEFAULT_LIST_TO,
  },
  {
    id: "prev-week",
    label: "24–30 Nov",
    from: "2026-11-24",
    to: "2026-11-30",
  },
  {
    id: "logger-move",
    label: "1–3 Oct (move)",
    from: "2026-10-01",
    to: "2026-10-03",
  },
  {
    id: "all",
    label: "All history",
    from: SAMPLE_HISTORY_FROM,
    to: DEFAULT_LIST_TO,
  },
];

/**
 * Reads fridge-page controls from the URL. Missing `from` / `to` become the seed last week.
 *
 * @param search - `useSearchParams` value
 * @returns Params for `GET /api/fridges/:key/readings`
 */
export function parseFridgeSearch(
  search: URLSearchParams,
): FridgeReadingsParams {
  const params: FridgeReadingsParams = {};
  const threshold = parseThreshold(search.get("threshold"));
  if (threshold !== undefined && threshold !== DEFAULT_THRESHOLD) {
    params.threshold = threshold;
  }
  params.from = parseDateBound(search.get("from")) ?? DEFAULT_LIST_FROM;
  params.to = parseDateBound(search.get("to")) ?? DEFAULT_LIST_TO;
  return params;
}

/**
 * Writes one chart control change. Default threshold and last-week dates are omitted.
 *
 * @param current - Existing search params (not mutated)
 * @param patch - Fields to set
 * @returns A new `URLSearchParams`
 */
export function patchFridgeSearch(
  current: URLSearchParams,
  patch: {
    threshold?: number;
    from?: string;
    to?: string;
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
  if (patch.from !== undefined) {
    setDateParam(next, "from", patch.from, DEFAULT_LIST_FROM);
  }
  if (patch.to !== undefined) {
    setDateParam(next, "to", patch.to, DEFAULT_LIST_TO);
  }
  return next;
}

/**
 * True when the chip matches the current window exactly.
 *
 * @param chip - Preset range
 * @param params - Parsed fridge query
 */
export function isWeekChipActive(
  chip: (typeof WEEK_CHIPS)[number],
  params: FridgeReadingsParams,
): boolean {
  return params.from === chip.from && params.to === chip.to;
}

function setDateParam(
  next: URLSearchParams,
  key: "from" | "to",
  value: string,
  defaultValue: string,
): void {
  if (value.length === 0 || value === defaultValue) {
    next.delete(key);
    return;
  }
  next.set(key, value);
}
