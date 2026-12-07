import type { Incident } from "./incident";
import type { StoredReading } from "./reading";
import type { FridgeStatus } from "./fridge";

/**
 * `GET /api/fridges/:fridgeKey/readings` body.
 */
export type FridgeDetail = {
  fridgeKey: string;
  branch: string;
  fridge: string;
  status: FridgeStatus;
  readings: StoredReading[];
  incidents: Incident[];
};

/**
 * Optional window for one fridge. History is bounded with `from` / `to`, not pages.
 */
export type FridgeReadingsParams = {
  threshold?: number;
  from?: string;
  to?: string;
};
