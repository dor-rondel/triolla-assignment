/**
 * Current bakery map: one location (city) per branch, several fridges,
 * several loggers per fridge. Committed config — not SQLite.
 *
 * Weekly ingest validates `(branch, fridge, loggerId)` against this list.
 * Historical sheets may still contain older fridge placements (e.g. a moved logger).
 */
import { normalizeLoggerId, normalizeName } from "./normalize.js";

/** One fridge and the loggers currently sitting in it. */
export type CatalogFridge = {
  name: string;
  loggerIds: readonly string[];
};

/** One city bakery. */
export type CatalogBranch = {
  name: string;
  fridges: readonly CatalogFridge[];
};

/**
 * Twelve city bakeries. NOTES hardware is included; remaining units are
 * take-home stand-ins (assumed, not from Summer).
 */
export const BRANCH_CATALOG: readonly CatalogBranch[] = [
  {
    name: "Tel Aviv",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-0417"] },
      { name: "Display 2", loggerIds: ["TL-0418"] },
    ],
  },
  {
    name: "Haifa",
    fridges: [
      { name: "Dairy", loggerIds: ["TL-0231", "TL-0232"] },
      { name: "Walk-in", loggerIds: ["TL-0233"] },
    ],
  },
  {
    name: "Jerusalem",
    fridges: [
      { name: "Dairy", loggerIds: ["TL-0512"] },
      { name: "Pastry", loggerIds: ["TL-0513"] },
    ],
  },
  {
    name: "Rishon Lezion",
    fridges: [
      { name: "Cream Cakes", loggerIds: ["TL-0388"] },
      { name: "Dairy", loggerIds: ["TL-0389"] },
    ],
  },
  {
    name: "Beersheba",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-0601"] },
      { name: "Dairy", loggerIds: ["TL-0602"] },
    ],
  },
  {
    name: "Netanya",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-0701"] },
      { name: "Display", loggerIds: ["TL-0702"] },
    ],
  },
  {
    name: "Ashdod",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-0801"] },
      { name: "Dairy", loggerIds: ["TL-0802"] },
    ],
  },
  {
    name: "Petah Tikva",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-0901"] },
      { name: "Pastry", loggerIds: ["TL-0902"] },
    ],
  },
  {
    name: "Holon",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-1001"] },
      { name: "Dairy", loggerIds: ["TL-1002"] },
    ],
  },
  {
    name: "Herzliya",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-1101"] },
      { name: "Display", loggerIds: ["TL-1102"] },
    ],
  },
  {
    name: "Eilat",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-1201"] },
      { name: "Dairy", loggerIds: ["TL-1202"] },
    ],
  },
  {
    name: "Modiin",
    fridges: [
      { name: "Walk-in", loggerIds: ["TL-1301"] },
      { name: "Pastry", loggerIds: ["TL-1302"] },
    ],
  },
];

/**
 * @param branch - Raw or canonical city name
 * @returns Catalog row, or `undefined` when the city is not in the map
 */
export function findCatalogBranch(branch: string): CatalogBranch | undefined {
  let canonical: string;
  try {
    canonical = normalizeName(branch);
  } catch {
    return undefined;
  }
  return BRANCH_CATALOG.find((row) => row.name === canonical);
}

/**
 * True when this triple is a current catalog assignment.
 * Does not infer fridge from logger (several loggers share a fridge).
 *
 * @param branch - City
 * @param fridge - Fridge name at that city
 * @param loggerId - Logger id claimed for that fridge
 */
export function isCatalogAssignment(
  branch: string,
  fridge: string,
  loggerId: string,
): boolean {
  const catalogBranch = findCatalogBranch(branch);
  if (catalogBranch === undefined) {
    return false;
  }
  let fridgeName: string;
  let logger: string;
  try {
    fridgeName = normalizeName(fridge);
    logger = normalizeLoggerId(loggerId);
  } catch {
    return false;
  }
  const catalogFridge = catalogBranch.fridges.find(
    (row) => row.name === fridgeName,
  );
  return (
    catalogFridge !== undefined && catalogFridge.loggerIds.includes(logger)
  );
}

/**
 * JSON payload for `GET /api/catalog`.
 *
 * @returns Deep copy safe to serialize
 */
export function catalogPayload(): readonly CatalogBranch[] {
  return BRANCH_CATALOG;
}
