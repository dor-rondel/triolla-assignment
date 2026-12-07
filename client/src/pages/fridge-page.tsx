import type { ReactElement } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useFridge } from "../api/hooks";
import { IncidentCard } from "../components/incident-card";
import { TemperatureChart } from "../components/temperature-chart";
import { Banner } from "../components/ui/banner";
import { Button } from "../components/ui/button";
import { Card, CardBody } from "../components/ui/card";
import { DateField } from "../components/ui/date-field";
import { FilterBar } from "../components/ui/filter-bar";
import { MetricTile } from "../components/ui/metric-tile";
import { PageShell } from "../components/ui/page-shell";
import { SectionHeading } from "../components/ui/section-heading";
import { Select } from "../components/ui/select";
import { StatusBadge } from "../components/ui/status-badge";
import { DEFAULT_THRESHOLD, THRESHOLD_SELECTOR_C } from "../lib/constants";
import { formatDurationMs, formatTempC } from "../lib/format";
import {
  latestReading,
  peakTempC,
  sortIncidentsForReview,
  toChartPoints,
  worstSustainedDurationMs,
} from "../lib/fridge-metrics";
import type { FridgeDetail } from "../types/fridge-detail";
import {
  isWeekChipActive,
  parseFridgeSearch,
  patchFridgeSearch,
  WEEK_CHIPS,
} from "./fridge-search";

/**
 * Fridge detail: windowed chart, threshold controls, and incident cards for that window.
 */
export function FridgePage(): ReactElement {
  const { fridgeKey: rawKey } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const fridgeKey = decodeFridgeKey(rawKey);
  const filters = parseFridgeSearch(searchParams);
  const threshold = filters.threshold ?? DEFAULT_THRESHOLD;
  const query = useFridge(fridgeKey ?? "", filters);

  function applyPatch(patch: Parameters<typeof patchFridgeSearch>[1]): void {
    setSearchParams(patchFridgeSearch(searchParams, patch));
  }

  return (
    <PageShell title="Fridge">
      <SectionHeading
        title={query.data?.fridge ?? "Fridge"}
        subtitle={headingSubtitle(query.data, query.isPending)}
        action={
          <Link
            className="inline-flex min-h-11 items-center text-sm font-medium text-accent"
            to="/"
          >
            Back
          </Link>
        }
      />

      {query.data !== undefined ? (
        <div className="mt-2">
          <StatusBadge status={query.data.status} />
        </div>
      ) : null}

      <ChartControls
        threshold={threshold}
        from={filters.from ?? ""}
        to={filters.to ?? ""}
        onPatch={applyPatch}
      />

      {query.isError && query.error.status === 404 ? (
        <Banner tone="error" className="mt-4">
          Fridge not found.{" "}
          <Link className="font-medium underline" to="/">
            Back to fridges
          </Link>
        </Banner>
      ) : null}

      {query.isError && query.error.status !== 404 ? (
        <Banner
          tone="error"
          className="mt-4"
          action={
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          {query.error.message}
        </Banner>
      ) : null}

      {fridgeKey === undefined && !query.isError ? (
        <Banner tone="error" className="mt-4">
          Fridge not found.{" "}
          <Link className="font-medium underline" to="/">
            Back to fridges
          </Link>
        </Banner>
      ) : null}

      {query.isPending &&
      query.data === undefined &&
      fridgeKey !== undefined &&
      !query.isError ? (
        <DetailSkeleton />
      ) : null}

      {query.data !== undefined ? (
        <FridgeBody detail={query.data} threshold={threshold} />
      ) : null}
    </PageShell>
  );
}

function FridgeBody({
  detail,
  threshold,
}: {
  detail: FridgeDetail;
  threshold: number;
}): ReactElement {
  const latest = latestReading(detail.readings);
  const peak = peakTempC(detail.readings);
  const worstSustained = worstSustainedDurationMs(detail.incidents);
  const incidents = sortIncidentsForReview(detail.incidents);
  const points = toChartPoints(detail.readings);

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile label="Peak" value={formatTempC(peak)} />
        <MetricTile
          label="Latest"
          value={
            latest === undefined
              ? "—"
              : latest.isError
                ? "ERR"
                : formatTempC(latest.tempC)
          }
        />
        <MetricTile
          label="Worst sustained"
          value={
            worstSustained === null ? "—" : formatDurationMs(worstSustained)
          }
        />
        <MetricTile label="Samples" value={String(detail.readings.length)} />
      </div>

      <Card className="mt-4 hidden md:block">
        <CardBody>
          {points.length === 0 ? (
            <p className="text-sm text-muted">No readings in this window.</p>
          ) : (
            <TemperatureChart points={points} threshold={threshold} />
          )}
        </CardBody>
      </Card>

      <SectionHeading
        className="mt-6"
        title="Incidents"
        subtitle={incidentSubtitle(incidents.length)}
      />
      {incidents.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          No incidents in this window at {threshold.toFixed(1)}°C.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {incidents.map((incident) => (
            <li
              key={`${incident.kind}-${incident.startedAt}-${incident.endedAt}-${incident.loggerId}`}
            >
              <IncidentCard incident={incident} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ChartControls({
  threshold,
  from,
  to,
  onPatch,
}: {
  threshold: number;
  from: string;
  to: string;
  onPatch: (patch: Parameters<typeof patchFridgeSearch>[1]) => void;
}): ReactElement {
  const params = { from, to };
  return (
    <div className="print-hidden mt-4 flex flex-col gap-3">
      <Select
        label="Too warm above"
        value={String(threshold)}
        onChange={(event) => onPatch({ threshold: Number(event.target.value) })}
      >
        {THRESHOLD_SELECTOR_C.map((celsius) => (
          <option key={celsius} value={String(celsius)}>
            {celsius.toFixed(1)}°C
            {celsius === DEFAULT_THRESHOLD ? " (default)" : ""}
          </option>
        ))}
      </Select>
      <FilterBar label="Week">
        {WEEK_CHIPS.map((chip) => (
          <Button
            key={chip.id}
            variant="chip"
            aria-pressed={isWeekChipActive(chip, params)}
            onClick={() => onPatch({ from: chip.from, to: chip.to })}
          >
            {chip.label}
          </Button>
        ))}
      </FilterBar>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DateField
          label="From"
          value={from}
          onChange={(event) => onPatch({ from: event.target.value })}
        />
        <DateField
          label="To"
          value={to}
          onChange={(event) => onPatch({ to: event.target.value })}
        />
      </div>
    </div>
  );
}

function headingSubtitle(
  detail: FridgeDetail | undefined,
  loading: boolean,
): string {
  if (loading && detail === undefined) {
    return "Loading readings…";
  }
  if (detail === undefined) {
    return "Temperature history";
  }
  return detail.branch;
}

function incidentSubtitle(count: number): string {
  if (count === 1) {
    return "1 in this window";
  }
  return `${String(count)} in this window`;
}

function decodeFridgeKey(raw: string | undefined): string | undefined {
  if (raw === undefined || raw.length === 0) {
    return undefined;
  }
  try {
    const decoded = decodeURIComponent(raw);
    return decoded.length > 0 ? decoded : undefined;
  } catch {
    return undefined;
  }
}

function DetailSkeleton(): ReactElement {
  return (
    <div className="mt-4 flex flex-col gap-3" aria-hidden>
      <div className="grid grid-cols-2 gap-3">
        {["a", "b", "c", "d"].map((key) => (
          <div key={key} className="h-16 animate-pulse rounded-xl bg-border" />
        ))}
      </div>
      <Card>
        <CardBody>
          <div className="h-64 animate-pulse rounded-lg bg-border" />
        </CardBody>
      </Card>
    </div>
  );
}
