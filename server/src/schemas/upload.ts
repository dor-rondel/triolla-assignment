import { z } from "zod";
import type { FileIdentity, UploadAssignments } from "../types/upload.js";

const nonEmpty = z.string().trim().min(1, "Required");

/**
 * Identity Summer picked for one raw logger file.
 */
export const fileIdentitySchema = z.object({
  branch: nonEmpty,
  loggerId: nonEmpty,
  fridge: nonEmpty,
});

/**
 * Map of original filename → identity. Combined files may be omitted.
 */
export const assignmentsSchema = z.record(fileIdentitySchema);

export type AssignmentsInput = z.infer<typeof assignmentsSchema>;

/**
 * @param value - Parsed JSON object
 * @returns Typed assignment map
 */
export function toUploadAssignments(
  value: AssignmentsInput,
): UploadAssignments {
  return value as Record<string, FileIdentity>;
}
