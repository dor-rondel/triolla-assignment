import type { FridgeReadingsParams } from "../types/fridge-detail";
import type { FridgeListParams } from "../types/fridge";

/**
 * Query keys. Fridge list and detail include only filters that are actually set.
 */
export const queryKeys = {
  catalog: ["catalog"] as const,
  catalogBranch: (branch: string) => ["catalog", "branch", branch] as const,
  fridges: (filters: FridgeListParams) =>
    ["fridges", compactFilters(filters)] as const,
  fridge: (fridgeKey: string, filters: FridgeReadingsParams) =>
    ["fridge", fridgeKey, compactFilters(filters)] as const,
};

/**
 * @param filters - Optional query fields
 * @returns `?a=1&b=2`, or `""` when nothing is set
 */
export function toQueryString(
  filters: Readonly<Record<string, string | number | undefined>>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(compactFilters(filters))) {
    params.set(key, String(value));
  }
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}

/**
 * Drops `undefined` and `""` so the cache key matches the request URL.
 *
 * @param filters - Optional query fields
 * @returns A new object; the input is not mutated
 */
export function compactFilters(
  filters: Readonly<Record<string, string | number | undefined>>,
): Record<string, string | number> {
  const compact: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") {
      compact[key] = value;
    }
  }
  return compact;
}
