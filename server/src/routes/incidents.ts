import type { Database } from "better-sqlite3";
import { Router } from "express";
import { listIncidentsHandler } from "../controllers/incidents-controller.js";
import { asyncHandler } from "../middleware/async-handler.js";

/**
 * @param db - Open database
 * @returns Router mounted at `/api/incidents`
 */
export function createIncidentsRouter(db: Database): Router {
  const router = Router();
  router.get(
    "/",
    asyncHandler((req, res) => {
      listIncidentsHandler(db, req, res);
    }),
  );
  return router;
}
