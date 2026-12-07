import type { FridgeStatus } from "../types/fridge";
import type { IncidentType } from "../types/incident";

/** Subtle list tint from the same tokens as `StatusBadge`. */
export const STATUS_SURFACE: Record<FridgeStatus, string> = {
  critical: "bg-critical/10",
  warning: "bg-warning/10",
  info: "bg-info/10",
  ok: "bg-ok/10",
};

/** Worst-status token for one incident kind (gap and ERR share `warning`). */
export const INCIDENT_KIND_STATUS: Record<IncidentType, FridgeStatus> = {
  sustained: "critical",
  gap: "warning",
  error: "warning",
  spike: "info",
};

/** Inspector-facing labels for a single episode (not the fridge rank pill). */
export const INCIDENT_KIND_LABEL: Record<IncidentType, string> = {
  sustained: "Sustained",
  gap: "Reporting gap",
  error: "Sensor ERR",
  spike: "Door-open",
};
