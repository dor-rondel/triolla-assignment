/**
 * Zod shapes for one parsed spreadsheet row.
 * These check that mapped cells exist as strings/numbers; they do not
 * canonicalize dates or convert Fahrenheit — that is `normalizeEntry`.
 */
import { z } from "zod";

/**
 * Temperature as it appears in the file: number, `ERR`, blank, or other text.
 * Blank becomes `null` so later normalization records `isError` instead of `0`.
 */
const temperatureSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((value): string | number | null => {
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  });

const nonEmptyString = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .pipe(z.string().min(1, "Missing value"));

/**
 * Combined sheet row: identity + time + temperature.
 */
export const combinedReadingRowSchema = z.object({
  loggerId: nonEmptyString,
  branch: nonEmptyString,
  fridge: nonEmptyString,
  recordedAt: nonEmptyString,
  temperature: temperatureSchema,
});

/**
 * Raw logger row: time and temperature only.
 */
export const rawReadingRowSchema = z.object({
  recordedAt: nonEmptyString,
  temperature: temperatureSchema,
});

/** Combined row after Zod (ready to become a {@link RawEntry}). */
export type CombinedReadingRow = z.infer<typeof combinedReadingRowSchema>;

/** Raw logger row after Zod. */
export type RawReadingRow = z.infer<typeof rawReadingRowSchema>;

/**
 * @param error - Zod failure
 * @returns First issue message, or a generic fallback
 */
export function zodRowReason(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid row";
}
