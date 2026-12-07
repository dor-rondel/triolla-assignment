import type { ReactElement } from "react";
import type { FridgeStatus } from "../../types/fridge";
import { cn } from "../../lib/cn";

export type StatusBadgeProps = {
  status: FridgeStatus;
  className?: string;
};

const STATUS_LABEL: Record<FridgeStatus, string> = {
  critical: "Sustained",
  warning: "Gap / ERR",
  info: "Door-open",
  ok: "No Incidents",
};

const STATUS_CLASS: Record<FridgeStatus, string> = {
  critical: "bg-critical/15 text-critical",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/15 text-info",
  ok: "bg-ok/15 text-ok",
};

/**
 * Semantic triage pill. Colors must stay on these tokens — no extra palette.
 *
 * @param props.status - Fridge worst-incident rank
 */
export function StatusBadge({
  status,
  className,
}: StatusBadgeProps): ReactElement {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 whitespace-nowrap min-h-7 items-center rounded-full px-2.5 text-xs font-medium",
        STATUS_CLASS[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
