import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { formatPeakAndLatest, formatRecordedAt } from "../lib/format";
import type { FridgeStatus, FridgeSummary } from "../types/fridge";
import { Card, CardBody } from "./ui/card";
import { StatusBadge } from "./ui/status-badge";
import { cn } from "../lib/cn";

const COUNT_PILLS: readonly {
  key: keyof Pick<
    FridgeSummary,
    "sustainedCount" | "gapCount" | "errorCount" | "spikeCount"
  >;
  label: string;
  status: FridgeStatus;
}[] = [
  { key: "sustainedCount", label: "Sustained", status: "critical" },
  { key: "gapCount", label: "Gaps", status: "warning" },
  { key: "errorCount", label: "ERR", status: "warning" },
  { key: "spikeCount", label: "Door-open", status: "info" },
];

const COUNT_CLASS: Record<FridgeStatus, string> = {
  critical: "bg-critical/15 text-critical",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/15 text-info",
  ok: "bg-ok/15 text-ok",
};

export type FridgeSummaryCardProps = {
  fridge: FridgeSummary;
  to: string;
};

/**
 * Mobile triage card: tint, worst-status pill, and non-zero incident counts.
 *
 * @param props.fridge - One `GET /api/fridges` row
 * @param props.to - Detail path (encoded key, optional threshold)
 */
export function FridgeSummaryCard({
  fridge,
  to,
}: FridgeSummaryCardProps): ReactElement {
  return (
    <Link to={to} className="block rounded-2xl">
      <Card status={fridge.status}>
        <CardBody className="flex flex-col gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm text-muted">{fridge.branch}</p>
            <p className="truncate font-medium">{fridge.fridge}</p>
          </div>
          <FridgeIncidentBadges fridge={fridge} />
          <p className="min-w-0 text-sm tabular-nums text-muted">
            {formatPeakAndLatest(fridge.peakTempC, fridge.latestTempC)}
            <span className="mx-1.5">·</span>
            <span className="whitespace-nowrap">
              {formatRecordedAt(fridge.latestRecordedAt)}
            </span>
          </p>
        </CardBody>
      </Card>
    </Link>
  );
}

/**
 * Incident chips for the card. Healthy is one pill; otherwise only kind counts
 * so “Sustained” is not repeated as both a rank badge and a count.
 *
 * @param props.fridge - Counts from the list payload
 */
export function FridgeIncidentBadges({
  fridge,
}: {
  fridge: FridgeSummary;
}): ReactElement {
  if (fridge.status === "ok") {
    return (
      <div className="flex min-w-0 flex-wrap gap-1.5">
        <StatusBadge status="ok" />
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap gap-1.5">
      <IncidentCountPills fridge={fridge} />
    </div>
  );
}

/**
 * Compact count chips. Zero counts stay hidden so the row stays scannable.
 *
 * @param props.fridge - Counts from the list payload
 */
export function IncidentCountPills({
  fridge,
}: {
  fridge: FridgeSummary;
}): ReactElement | null {
  const pills = COUNT_PILLS.filter((pill) => fridge[pill.key] > 0);
  if (pills.length === 0) {
    return null;
  }
  return (
    <>
      {pills.map((pill) => (
        <span
          key={pill.key}
          className={cn(
            "inline-flex shrink-0 whitespace-nowrap min-h-7 items-center rounded-full px-2 text-xs font-medium tabular-nums",
            COUNT_CLASS[pill.status],
          )}
        >
          {pill.label} {fridge[pill.key]}
        </span>
      ))}
    </>
  );
}
