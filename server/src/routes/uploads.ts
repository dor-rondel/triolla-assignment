import type { Database } from "better-sqlite3";
import { Router } from "express";
import {
  ingestUploads,
  previewUploads,
} from "../controllers/uploads-controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { uploadFiles } from "../middleware/upload.js";

/**
 * @param db - Open database (ingest only)
 * @returns Router mounted at `/api/uploads`
 */
export function createUploadsRouter(db: Database): Router {
  const router = Router();

  router.post(
    "/preview",
    uploadFiles,
    asyncHandler((req, res) => {
      previewUploads(db, req, res);
    }),
  );

  router.post(
    "/",
    uploadFiles,
    asyncHandler((req, res) => {
      ingestUploads(db, req, res);
    }),
  );

  return router;
}
