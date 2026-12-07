import { Router } from "express";
import {
  getCatalog,
  getCatalogBranch,
} from "../controllers/catalog-controller.js";

/**
 * @returns Router mounted at `/api/catalog`
 */
export function createCatalogRouter(): Router {
  const router = Router();
  router.get("/", getCatalog);
  router.get("/branches/:branchName", getCatalogBranch);
  return router;
}
