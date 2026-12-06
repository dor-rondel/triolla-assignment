import type { Database } from "better-sqlite3";
import { Router } from "express";
import { createCatalogRouter } from "./catalog.js";
import { createDemoRouter } from "./demo.js";
import { createFridgesRouter } from "./fridges.js";
import { createHealthRouter } from "./health.js";
import { createIncidentsRouter } from "./incidents.js";
import { createUploadsRouter } from "./uploads.js";

/**
 * @param db - Open database shared by ingest and query
 * @returns Router mounted at `/api`
 */
export function createApiRouter(db: Database): Router {
  const router = Router();
  router.use("/health", createHealthRouter());
  router.use("/catalog", createCatalogRouter());
  router.use("/uploads", createUploadsRouter(db));
  router.use("/fridges", createFridgesRouter(db));
  router.use("/incidents", createIncidentsRouter(db));
  router.use("/demo", createDemoRouter(db));
  return router;
}
