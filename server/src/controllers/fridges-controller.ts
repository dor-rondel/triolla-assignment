import type { Database } from "better-sqlite3";
import type { Request, Response } from "express";
import { httpError } from "../errors.js";
import { parseWithSchema } from "../middleware/validate.js";
import {
  fridgeKeyParamSchema,
  fridgeListQuerySchema,
  fridgeReadingsQuerySchema,
} from "../schemas/query.js";
import {
  getFridgeReadings,
  listFridgeSummaries,
} from "../services/fridge-query-service.js";
import { parseFridgeKey } from "../util/fridge-key.js";

/**
 * Dashboard fridge list.
 *
 * @param db - Open database
 * @param req - Query filters
 * @param res - `{ fridges, total, page, limit }`
 */
export function listFridgesHandler(
  db: Database,
  req: Request,
  res: Response,
): void {
  const query = parseWithSchema(
    fridgeListQuerySchema,
    req.query,
    "Invalid query",
  );
  res.json(listFridgeSummaries(db, query));
}

/**
 * One fridge's readings and incidents.
 *
 * @param db - Open database
 * @param req - `fridgeKey` param plus query
 * @param res - Detail JSON
 */
export function getFridgeReadingsHandler(
  db: Database,
  req: Request,
  res: Response,
): void {
  const encodedKey = parseWithSchema(
    fridgeKeyParamSchema,
    req.params.fridgeKey,
    "Invalid fridge",
  );
  let decoded = encodedKey;
  try {
    decoded = decodeURIComponent(encodedKey);
  } catch {
    throw httpError(400, "Invalid fridge");
  }
  const parts = parseFridgeKey(decoded);
  if (parts === undefined) {
    throw httpError(400, "Invalid fridge");
  }
  const query = parseWithSchema(
    fridgeReadingsQuerySchema,
    req.query,
    "Invalid query",
  );
  let detail;
  try {
    detail = getFridgeReadings(db, parts.branch, parts.fridge, query);
  } catch {
    throw httpError(400, "Invalid fridge");
  }
  if (detail === undefined) {
    throw httpError(404, "Fridge not found");
  }
  res.json(detail);
}
