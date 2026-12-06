import type { Database } from "better-sqlite3";
import { Router } from "express";
import {
  getFridgeReadingsHandler,
  listFridgesHandler,
} from "../controllers/fridges-controller.js";
import { asyncHandler } from "../middleware/async-handler.js";

/**
 * @param db - Open database
 * @returns Router mounted at `/api/fridges`
 */
export function createFridgesRouter(db: Database): Router {
  const router = Router();
  router.get(
    "/",
    asyncHandler((req, res) => {
      listFridgesHandler(db, req, res);
    }),
  );
  router.get(
    "/:fridgeKey/readings",
    asyncHandler((req, res) => {
      getFridgeReadingsHandler(db, req, res);
    }),
  );
  return router;
}
