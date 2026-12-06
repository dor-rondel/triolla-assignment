/**
 * Stable identity for a fridge across files: normalized branch + fridge name.
 * Logger IDs are intentionally excluded so a relocated logger does not merge histories.
 * Callers must pass already-normalized, non-empty names — never build `::`.
 *
 * @param branch - Already name-normalized branch (e.g. `Tel Aviv`)
 * @param fridge - Already name-normalized fridge (e.g. `Display 2`)
 * @returns Key used to group readings by fridge. Call at query time; not a database column.
 */
export function fridgeKey(branch: string, fridge: string): string {
  return `${branch}::${fridge}`;
}

/**
 * Splits a fridge key from a URL param. Rejects empty halves and extra `::`.
 *
 * @param raw - Decoded `branch::fridge`
 * @returns Parts, or `undefined` when the key is not two non-empty names
 */
export function parseFridgeKey(
  raw: string,
): { branch: string; fridge: string } | undefined {
  const trimmed = raw.split("\0").join("").trim();
  const separator = trimmed.indexOf("::");
  if (separator <= 0) {
    return undefined;
  }
  const branch = trimmed.slice(0, separator).trim();
  const fridge = trimmed.slice(separator + 2).trim();
  if (branch.length === 0 || fridge.length === 0 || fridge.includes("::")) {
    return undefined;
  }
  return { branch, fridge };
}
