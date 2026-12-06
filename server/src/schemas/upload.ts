import { z } from "zod";
import type { FileIdentity, UploadAssignments } from "../types/upload.js";
import { filenameSchema, loggerIdSchema, placeNameSchema } from "./fields.js";

/**
 * Identity Summer picked for one raw logger file (legacy mixed ingest).
 */
export const fileIdentitySchema = z.object({
  branch: placeNameSchema,
  loggerId: loggerIdSchema,
  fridge: placeNameSchema,
});

/**
 * Map of original filename → identity. Combined files may be omitted.
 */
export const assignmentsSchema = z.record(filenameSchema, fileIdentitySchema);

export type AssignmentsInput = z.infer<typeof assignmentsSchema>;

/**
 * Weekly form: location is a separate field; each file names fridge + logger.
 */
export const weeklyAssignmentSchema = z.object({
  loggerId: loggerIdSchema,
  fridge: placeNameSchema,
});

export const weeklyAssignmentsSchema = z.record(
  filenameSchema,
  weeklyAssignmentSchema,
);

export const weeklyBranchSchema = placeNameSchema;

export type WeeklyAssignmentsInput = z.infer<typeof weeklyAssignmentsSchema>;

/**
 * @param value - Parsed JSON object
 * @returns Typed assignment map
 */
export function toUploadAssignments(
  value: AssignmentsInput,
): UploadAssignments {
  return value as Record<string, FileIdentity>;
}
