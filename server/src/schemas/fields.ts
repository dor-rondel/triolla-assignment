/**
 * Shared Zod pieces for HTTP query/body fields.
 * Trim, strip NULs, cap length — then let domain code apply catalog checks.
 */
import { z } from "zod";

const MAX_NAME = 80;
const MAX_LOGGER = 32;
const MAX_FILENAME = 200;

/**
 * @param value - Untrusted string
 * @returns Trimmed string without NUL bytes
 */
function sanitizeText(value: string): string {
  return value.split("\0").join("").trim();
}

const sanitizedString = z
  .string()
  .transform(sanitizeText)
  .pipe(z.string().min(1, "Required"));

/**
 * City or fridge label from a form. Canonical casing is applied later.
 */
export const placeNameSchema = sanitizedString.pipe(
  z
    .string()
    .max(MAX_NAME)
    .regex(/^[\p{L}\p{N} .'-]+$/u, "Invalid name"),
);

/**
 * Logger id (`TL-0417`). Case is folded at stamp/normalize time.
 */
export const loggerIdSchema = sanitizedString.pipe(
  z
    .string()
    .max(MAX_LOGGER)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "Invalid logger id"),
);

/**
 * Upload basename used as an assignments map key.
 */
export const filenameSchema = sanitizedString.pipe(
  z
    .string()
    .max(MAX_FILENAME)
    .refine((value) => value !== "." && value !== "..", "Invalid filename")
    .refine(
      (value) => !value.includes("/") && !value.includes("\\"),
      "Invalid filename",
    ),
);

/**
 * Ministry-style Celsius cutoff. Default is applied in the service when omitted.
 */
export const thresholdQuerySchema = z.coerce
  .number({ invalid_type_error: "threshold must be a number" })
  .finite()
  .gte(0)
  .lte(40);

/**
 * Canonical timestamp or date-only bound for reading windows.
 */
export const timestampBoundSchema = z
  .string()
  .transform(sanitizeText)
  .pipe(
    z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?$/,
        "Invalid timestamp",
      ),
  );
