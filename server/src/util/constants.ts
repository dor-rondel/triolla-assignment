/**
 * Default Ministry-style breach cutoff: `tempC > DEFAULT_THRESHOLD`.
 * Query APIs pass this unless Summer (or an inspector) asks for another value such as `7`.
 */
export const DEFAULT_THRESHOLD = 5;

/**
 * Assumed logger cadence until Summer confirms.
 * Adjacent samples farther than this are a **reporting gap** (e.g. 30 min = one missed beat).
 * This is not a minimum duration for a sustained temperature incident.
 */
export const EXPECTED_INTERVAL_MS = 15 * 60 * 1000;
