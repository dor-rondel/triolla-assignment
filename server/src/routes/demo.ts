import type { Database } from "better-sqlite3";
import { Router } from "express";
import { resetDemoHandler } from "../controllers/demo-controller.js";
import { asyncHandler } from "../middleware/async-handler.js";

/**
 * @param db - Open database
 * @returns Router mounted at `/api/demo`
 */
export function createDemoRouter(db: Database): Router {
  const router = Router();
  router.post(
    "/reset",
    asyncHandler((req, res) => {
      resetDemoHandler(db, req, res);
    }),
  );
  return router;
}
