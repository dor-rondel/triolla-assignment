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
const incidentTypeSchema = z.enum(["gap", "spike", "sustained", "error"]);

/**
 * `GET /api/fridges` query.
 * `page` / `limit` default when omitted so the list envelope is always complete.
 */
export const fridgeListQuerySchema = z.object({
  threshold: thresholdQuerySchema.optional(),
  branch: placeNameSchema.optional(),
  status: fridgeStatusSchema.optional(),
  incidentType: incidentTypeSchema.optional(),
  from: timestampBoundSchema.optional(),
  to: timestampBoundSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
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
  incidentType: incidentTypeSchema.optional(),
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
