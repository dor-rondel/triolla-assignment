import {
  keepPreviousData,
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { CatalogBranchOptions, CatalogResponse } from "../types/catalog";
import type {
  FridgeDetail,
  FridgeReadingsParams,
} from "../types/fridge-detail";
import type { FridgeListParams, FridgeListResponse } from "../types/fridge";
import type { IngestSuccess, WeeklyUploadInput } from "../types/upload";
import {
  fetchCatalog,
  fetchCatalogBranch,
  fetchFridge,
  fetchFridges,
  resetDemo,
  uploadWeekly,
} from "./endpoints";
import { ApiError, unwrap } from "./http";
import { queryKeys } from "./query-keys";

const CATALOG_STALE_MS = 30_000;

/**
 * Bakery map. Cached for 30s and shared by the upload form and branch filters.
 *
 * @returns Catalog query. Failures are {@link ApiError}
 */
export function useCatalog(): UseQueryResult<CatalogResponse, ApiError> {
  return useQuery({
    queryKey: queryKeys.catalog,
    queryFn: async ({ signal }) => unwrap(await fetchCatalog(signal)),
    staleTime: CATALOG_STALE_MS,
  });
}

/**
 * Fridge names and logger ids for one bakery. Disabled until a city is chosen.
 *
 * @param branch - Canonical city name from the catalog picker
 * @returns Branch options query
 */
export function useCatalogBranch(
  branch: string,
): UseQueryResult<CatalogBranchOptions, ApiError> {
  return useQuery({
    queryKey: queryKeys.catalogBranch(branch),
    queryFn: async ({ signal }) =>
      unwrap(await fetchCatalogBranch(branch, signal)),
    staleTime: CATALOG_STALE_MS,
    enabled: branch.trim().length > 0,
  });
}

/**
 * Dashboard fridge list. Keeps the previous page of data while the next key loads.
 * Does not invalidate itself; upload and demo reset do that in later UI work.
 *
 * @param filters - Threshold, branch, status, incidentType, dates, and paging
 * @returns List query
 */
export function useFridges(
  filters: FridgeListParams = {},
): UseQueryResult<FridgeListResponse, ApiError> {
  return useQuery({
    queryKey: queryKeys.fridges(filters),
    queryFn: async ({ signal }) => unwrap(await fetchFridges(filters, signal)),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}

/**
 * One fridge's readings and incidents. Disabled until `fridgeKey` is non-empty.
 * A 404 is {@link ApiError} with `status === 404`.
 *
 * @param fridgeKey - Raw `branch::fridge`
 * @param filters - Threshold and week window
 * @returns Detail query
 */
export function useFridge(
  fridgeKey: string,
  filters: FridgeReadingsParams = {},
): UseQueryResult<FridgeDetail, ApiError> {
  return useQuery({
    queryKey: queryKeys.fridge(fridgeKey, filters),
    queryFn: async ({ signal }) =>
      unwrap(await fetchFridge(fridgeKey, filters, signal)),
    staleTime: 0,
    enabled: fridgeKey.trim().length > 0,
  });
}

/**
 * Weekly ingest. Does not invalidate caches; the upload page does that after success.
 *
 * @returns Mutation of inserted / skipped counts
 */
export function useUploadWeekly(): UseMutationResult<
  IngestSuccess,
  ApiError,
  WeeklyUploadInput
> {
  return useMutation({
    mutationFn: async (input) => unwrap(await uploadWeekly(input)),
  });
}

/**
 * Wipes stored readings. Does not invalidate caches; the shell confirm does that after success.
 *
 * @returns Mutation that resolves to `undefined` on 204
 */
export function useResetDemo(): UseMutationResult<undefined, ApiError, void> {
  return useMutation({
    mutationFn: async () => unwrap(await resetDemo()),
  });
}
