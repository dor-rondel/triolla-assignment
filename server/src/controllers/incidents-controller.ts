import type { Database } from "better-sqlite3";
import type { Request, Response } from "express";
import { parseWithSchema } from "../middleware/validate.js";
import { incidentListQuerySchema } from "../schemas/query.js";
import { listIncidents } from "../services/incident-query-service.js";

/**
 * Flattened incidents across fridges.
 *
 * @param db - Open database
 * @param req - Query filters
 * @param res - Incidents JSON
 */
export function listIncidentsHandler(
  db: Database,
  req: Request,
  res: Response,
): void {
  const query = parseWithSchema(
    incidentListQuerySchema,
    req.query,
    "Invalid query",
  );
  res.json({ incidents: listIncidents(db, query) });
}
