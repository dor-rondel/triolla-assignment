import type { Database } from "better-sqlite3";
import { Router } from "express";
import { createHealthRouter } from "./health.js";
import { createUploadsRouter } from "./uploads.js";

/**
 * @param db - Open database shared by ingest
 * @returns Router mounted at `/api`
 */
export function createApiRouter(db: Database): Router {
  const router = Router();
  router.use("/health", createHealthRouter());
  router.use("/uploads", createUploadsRouter(db));
  return router;
}
