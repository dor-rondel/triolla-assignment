import type { Request, Response } from "express";
import { catalogPayload } from "../util/branch-catalog.js";

/**
 * Static bakery map for the weekly location forms.
 *
 * @param _req - Unused
 * @param res - Catalog JSON
 */
export function getCatalog(_req: Request, res: Response): void {
  res.json({ branches: catalogPayload() });
}
