import type { Request, Response } from "express";
import { httpError } from "../errors.js";
import { parseWithSchema } from "../middleware/validate.js";
import { placeNameSchema } from "../schemas/fields.js";
import {
  catalogBranchOptions,
  catalogPayload,
} from "../util/branch-catalog.js";

/**
 * Static bakery map for dashboard pills and the upload bakery picker.
 *
 * @param _req - Unused
 * @param res - Catalog JSON
 */
export function getCatalog(_req: Request, res: Response): void {
  res.json({ branches: catalogPayload() });
}

/**
 * Fridge names and logger ids for one bakery after Summer picks a city.
 *
 * @param req - `branchName` path param
 * @param res - `{ name, fridgeNames, loggerIds }`
 */
export function getCatalogBranch(req: Request, res: Response): void {
  const branchName = parseWithSchema(
    placeNameSchema,
    req.params.branchName,
    "Invalid branch",
  );
  const options = catalogBranchOptions(branchName);
  if (options === undefined) {
    throw httpError(404, "Branch not found");
  }
  res.json(options);
}
