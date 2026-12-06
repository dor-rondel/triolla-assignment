import type { Database } from "better-sqlite3";
import type { Request, Response } from "express";
import { resetDemo } from "../services/demo-service.js";

/**
 * Wipes stored readings. Does not reload seed data.
 *
 * @param db - Open database
 * @param _req - Unused
 * @param res - Empty 204
 */
export function resetDemoHandler(
  db: Database,
  _req: Request,
  res: Response,
): void {
  resetDemo(db);
  res.status(204).end();
}
