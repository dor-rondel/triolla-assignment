import type { CatalogBranchOptions, CatalogResponse } from "../types/catalog";
import type {
  FridgeDetail,
  FridgeReadingsParams,
} from "../types/fridge-detail";
import type { FridgeListParams, FridgeListResponse } from "../types/fridge";
import type { IngestSuccess, WeeklyUploadInput } from "../types/upload";
import type { HttpResult } from "./http";
import { requestJson } from "./http";
import { toQueryString } from "./query-keys";

/**
 * `GET /api/catalog`.
 *
 * @param signal - Abort signal from Query
 */
export function fetchCatalog(
  signal?: AbortSignal,
): Promise<HttpResult<CatalogResponse>> {
  return requestJson<CatalogResponse>("/api/catalog", { signal });
}

/**
 * `GET /api/catalog/branches/:branchName`. Fridge names and bakery logger ids.
 *
 * @param branch - City chosen on the upload form
 * @param signal - Abort signal from Query
 */
export function fetchCatalogBranch(
  branch: string,
  signal?: AbortSignal,
): Promise<HttpResult<CatalogBranchOptions>> {
  return requestJson<CatalogBranchOptions>(
    `/api/catalog/branches/${encodeURIComponent(branch)}`,
    { signal },
  );
}

/**
 * `GET /api/fridges`. Unset filters are omitted so the server applies page/limit defaults.
 *
 * @param filters - Threshold, branch, status, incidentType, dates, and paging. Empty values are omitted
 * @param signal - Abort signal from Query
 */
export function fetchFridges(
  filters: FridgeListParams = {},
  signal?: AbortSignal,
): Promise<HttpResult<FridgeListResponse>> {
  const query = toQueryString({
    threshold: filters.threshold,
    branch: filters.branch,
    status: filters.status,
    incidentType: filters.incidentType,
    from: filters.from,
    to: filters.to,
    page: filters.page,
    limit: filters.limit,
  });
  return requestJson<FridgeListResponse>(`/api/fridges${query}`, { signal });
}

/**
 * `GET /api/fridges/:fridgeKey/readings`.
 *
 * @param fridgeKey - Raw `branch::fridge`. Encoded in the path
 * @param filters - Threshold and `from` / `to` window
 * @param signal - Abort signal from Query
 */
export function fetchFridge(
  fridgeKey: string,
  filters: FridgeReadingsParams = {},
  signal?: AbortSignal,
): Promise<HttpResult<FridgeDetail>> {
  const query = toQueryString({
    threshold: filters.threshold,
    from: filters.from,
    to: filters.to,
  });
  const path = `/api/fridges/${encodeURIComponent(fridgeKey)}/readings${query}`;
  return requestJson<FridgeDetail>(path, { signal });
}

/**
 * `POST /api/uploads/weekly`. Field names match multer: `files`, plus `branch` and `assignments`.
 *
 * @param input - Location, filename map, and at least one file
 * @param signal - Optional abort signal. Query mutations in this version do not supply one
 */
export function uploadWeekly(
  input: WeeklyUploadInput,
  signal?: AbortSignal,
): Promise<HttpResult<IngestSuccess>> {
  const body = new FormData();
  body.set("branch", input.branch);
  body.set("assignments", JSON.stringify(input.assignments));
  for (const file of input.files) {
    body.append("files", file, file.name);
  }
  return requestJson<IngestSuccess>("/api/uploads/weekly", {
    method: "POST",
    body,
    signal,
  });
}

/**
 * `POST /api/demo/reset`. Success is HTTP 204 with no body.
 *
 * @param signal - Optional abort signal
 */
export function resetDemo(
  signal?: AbortSignal,
): Promise<HttpResult<undefined>> {
  return requestJson<undefined>("/api/demo/reset", {
    method: "POST",
    signal,
  });
}
