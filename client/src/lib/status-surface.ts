import type { FridgeStatus } from "../types/fridge";

/** Subtle list tint from the same tokens as `StatusBadge`. */
export const STATUS_SURFACE: Record<FridgeStatus, string> = {
  critical: "bg-critical/10",
  warning: "bg-warning/10",
  info: "bg-info/10",
  ok: "bg-ok/10",
};
