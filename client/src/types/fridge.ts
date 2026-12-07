/**
 * Triage rank derived from the worst incident on a fridge.
 * Matches `GET /api/fridges` `status`.
 */
export type FridgeStatus = "critical" | "warning" | "info" | "ok";
