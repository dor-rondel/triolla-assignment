/**
 * Formats a latest temperature. Never prints `0°C` for a missing / `ERR` sample.
 *
 * @param tempC - Celsius, or `null` when the reading is unusable
 * @returns `5.4°C` or `ERR`
 */
export function formatTempC(tempC: number | null): string {
  if (tempC === null) {
    return "ERR";
  }
  return `${tempC.toFixed(1)}°C`;
}

/**
 * Peak for the “went above” filter, plus latest when the fridge has cooled off.
 *
 * @param peakTempC - Highest healthy sample
 * @param latestTempC - Most recent sample
 */
export function formatPeakAndLatest(
  peakTempC: number | null,
  latestTempC: number | null,
): string {
  if (peakTempC === null) {
    return formatTempC(latestTempC);
  }
  const peak = `Peak ${formatTempC(peakTempC)}`;
  if (latestTempC === peakTempC) {
    return peak;
  }
  return `${peak} · now ${formatTempC(latestTempC)}`;
}

/**
 * Shows a canonical timestamp without a `T` separator.
 *
 * @param recordedAt - `YYYY-MM-DDTHH:mm:ss`, or `null`
 * @returns Display string, or em dash when missing
 */
export function formatRecordedAt(recordedAt: string | null): string {
  if (recordedAt === null || recordedAt.length === 0) {
    return "—";
  }
  return recordedAt.replace("T", " ");
}
