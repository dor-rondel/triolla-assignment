/**
 * Joins class names, dropping falsy entries.
 *
 * @param parts - Class strings or skipped values
 * @returns Space-separated class list
 */
export function cn(...parts: readonly (string | false | undefined)[]): string {
  return parts.filter((part): part is string => Boolean(part)).join(" ");
}
