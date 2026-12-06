/**
 * Zod schemas for fridge/incident query strings and fridge-key params.
 */
import { z } from "zod";
import {
  placeNameSchema,
  thresholdQuerySchema,
  timestampBoundSchema,
} from "./fields.js";

const fridgeStatusSchema = z.enum(["critical", "warning", "info", "ok"]);
const incidentKindSchema = z.enum(["gap", "spike", "sustained", "error"]);

/**
 * `GET /api/fridges` query.
 */
export const fridgeListQuerySchema = z.object({
  threshold: thresholdQuerySchema.optional(),
  branch: placeNameSchema.optional(),
  status: fridgeStatusSchema.optional(),
});

export type FridgeListQuery = z.infer<typeof fridgeListQuerySchema>;

/**
 * `GET /api/fridges/:fridgeKey/readings` query.
 */
export const fridgeReadingsQuerySchema = z.object({
  threshold: thresholdQuerySchema.optional(),
  from: timestampBoundSchema.optional(),
  to: timestampBoundSchema.optional(),
});

export type FridgeReadingsQuery = z.infer<typeof fridgeReadingsQuerySchema>;

/**
 * `GET /api/incidents` query.
 */
export const incidentListQuerySchema = z.object({
  threshold: thresholdQuerySchema.optional(),
  kind: incidentKindSchema.optional(),
  branch: placeNameSchema.optional(),
});

export type IncidentListQuery = z.infer<typeof incidentListQuerySchema>;

/**
 * Encoded `branch::fridge` path segment.
 */
export const fridgeKeyParamSchema = z
  .string()
  .transform((value) => value.split("\0").join("").trim())
  .pipe(z.string().min(3).max(160));
