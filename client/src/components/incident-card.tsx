import type { ReactElement } from "react";
import { formatDurationMs, formatRecordedAt, formatTempC } from "../lib/format";
import {
  INCIDENT_KIND_LABEL,
  INCIDENT_KIND_STATUS,
  STATUS_SURFACE,
} from "../lib/status-surface";
import type { Incident } from "../types/incident";
import { Card, CardBody } from "./ui/card";
import { cn } from "../lib/cn";

export type IncidentCardProps = {
  incident: Incident;
};

/**
 * One classified episode in the current chart window, with times and peak for review.
 *
 * @param props.incident - Episode from the fridge detail payload
 */
export function IncidentCard({ incident }: IncidentCardProps): ReactElement {
  const status = INCIDENT_KIND_STATUS[incident.kind];
  const peak =
    incident.peakTempC === null ? "—" : formatTempC(incident.peakTempC);
  const span =
    incident.startedAt === incident.endedAt
      ? formatRecordedAt(incident.startedAt)
      : `${formatRecordedAt(incident.startedAt)} → ${formatRecordedAt(incident.endedAt)}`;

  return (
    <Card className={STATUS_SURFACE[status]}>
      <CardBody className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-medium",
              status === "critical" && "bg-critical/15 text-critical",
              status === "warning" && "bg-warning/15 text-warning",
              status === "info" && "bg-info/15 text-info",
            )}
          >
            {INCIDENT_KIND_LABEL[incident.kind]}
          </span>
          <p className="text-sm tabular-nums text-muted">
            {formatDurationMs(incident.durationMs)}
          </p>
        </div>
        <p className="text-sm tabular-nums">{span}</p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted">Peak</dt>
            <dd className="tabular-nums">{peak}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Samples</dt>
            <dd className="tabular-nums">{incident.readingCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Logger</dt>
            <dd className="tabular-nums">{incident.loggerId}</dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}
