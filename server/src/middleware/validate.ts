import type { ZodType } from "zod";
import { httpError } from "../errors.js";

/**
 * Parses `data` with `schema`. Throws 400 when invalid.
 *
 * @param schema - Zod schema
 * @param data - Unknown input (query, body, or multipart field)
 * @param message - Error string when parse fails
 * @returns Parsed value
 */
export function parseWithSchema<T>(
  schema: ZodType<T>,
  data: unknown,
  message: string,
): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw httpError(400, message, parsed.error.flatten());
  }
  return parsed.data;
}
