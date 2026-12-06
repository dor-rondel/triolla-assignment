/**
 * Stable identity for a fridge across files: normalized branch + fridge name.
 * Logger IDs are intentionally excluded so a relocated logger does not merge histories.
 * Callers must pass already-normalized, non-empty names — never build `::`.
 *
 * @param branch - Already name-normalized branch (e.g. `Tel Aviv`)
 * @param fridge - Already name-normalized fridge (e.g. `Display 2`)
 * @returns Key used to group entries and assignments. Call at query/group time; not stored on the entry.
 */
export function fridgeKey(branch: string, fridge: string): string {
  return `${branch}::${fridge}`;
}
