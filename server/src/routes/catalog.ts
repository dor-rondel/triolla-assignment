import { Router } from "express";
import { getCatalog } from "../controllers/catalog-controller.js";

/**
 * @returns Router mounted at `/api/catalog`
 */
export function createCatalogRouter(): Router {
  const router = Router();
  router.get("/", getCatalog);
  return router;
}
