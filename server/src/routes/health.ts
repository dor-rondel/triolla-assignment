import { Router } from "express";
import { getHealth } from "../controllers/health-controller.js";

/**
 * @returns Router mounted at `/api/health`
 */
export function createHealthRouter(): Router {
  const router = Router();
  router.get("/", getHealth);
  return router;
}
