import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type MetricTileProps = {
  label: string;
  value: ReactNode;
  className?: string;
};

/**
 * Label plus a large tabular value (temps, durations, counts).
 *
 * @param props.label - Short caption
 * @param props.value - Already-formatted figure (`5.4°C`, `45m`, `ERR`)
 */
export function MetricTile({
  label,
  value,
  className,
}: MetricTileProps): ReactElement {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-surface-raised px-4 py-3",
        className,
      )}
    >
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight">
        {value}
      </p>
    </div>
  );
}
