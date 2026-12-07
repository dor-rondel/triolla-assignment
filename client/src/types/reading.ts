/**
 * One stored sample. `tempC` is `null` when {@link isError} is true — never `0`.
 */
export type StoredReading = {
  loggerId: string;
  branch: string;
  fridge: string;
  recordedAt: string;
  tempC: number | null;
  isError: boolean;
  sourceFile: string;
};
