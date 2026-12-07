import type { ReactElement } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCatalog, useFridges } from "../api/hooks";
import {
  FridgeIncidentBadges,
  FridgeSummaryCard,
} from "../components/fridge-summary-card";
import { Banner } from "../components/ui/banner";
import { Button } from "../components/ui/button";
import { Card, CardBody } from "../components/ui/card";
import { DateField } from "../components/ui/date-field";
import { FilterBar } from "../components/ui/filter-bar";
import { PageShell } from "../components/ui/page-shell";
import { Select } from "../components/ui/select";
import { ResponsiveList } from "../components/ui/data-row";
import { SectionHeading } from "../components/ui/section-heading";
import { DEFAULT_THRESHOLD, THRESHOLD_SELECTOR_C } from "../lib/constants";
import { formatPeakAndLatest, formatRecordedAt } from "../lib/format";
import { STATUS_SURFACE } from "../lib/status-surface";
import {
  fridgeDetailPath,
  hasAdditiveListFilter,
  INCIDENT_PILLS,
  parseDashboardSearch,
  patchDashboardSearch,
} from "./dashboard-search";

/**
 * Paginated fridge triage. Filters and page live in the URL; list data comes from Query.
 */
export function DashboardPage(): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseDashboardSearch(searchParams);
  const threshold = filters.threshold ?? DEFAULT_THRESHOLD;
  const catalog = useCatalog();
  const list = useFridges(filters);

  const page = list.data?.page ?? filters.page ?? 1;
  const limit = list.data?.limit ?? 12;
  const total = list.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const fridges = list.data?.fridges ?? [];

  function applyPatch(patch: Parameters<typeof patchDashboardSearch>[1]): void {
    setSearchParams(patchDashboardSearch(searchParams, patch));
  }

  return (
    <PageShell title="Fridges">
      <SectionHeading
        title="Triage"
        subtitle={listSubtitle(
          list.isPending && list.data === undefined,
          total,
        )}
      />

      <div className="print-hidden mt-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DateField
            label="From"
            value={filters.from ?? ""}
            onChange={(event) => applyPatch({ from: event.target.value })}
          />
          <DateField
            label="To"
            value={filters.to ?? ""}
            onChange={(event) => applyPatch({ to: event.target.value })}
          />
        </div>
        <Select
          label="Too warm above"
          value={String(threshold)}
          onChange={(event) =>
            applyPatch({ threshold: Number(event.target.value) })
          }
        >
          {THRESHOLD_SELECTOR_C.map((celsius) => (
            <option key={celsius} value={String(celsius)}>
              {celsius.toFixed(1)}°C
              {celsius === DEFAULT_THRESHOLD ? " (default)" : ""}
            </option>
          ))}
        </Select>
        <FilterBar label="Branch">
          <Button
            variant="chip"
            aria-pressed={filters.branch === undefined}
            onClick={() => applyPatch({ clearBranch: true })}
          >
            All branches
          </Button>
          {(catalog.data?.branches ?? []).map((branch) => (
            <Button
              key={branch.name}
              variant="chip"
              aria-pressed={filters.branch === branch.name}
              onClick={() => applyPatch({ branch: branch.name })}
            >
              {branch.name}
            </Button>
          ))}
        </FilterBar>
        <FilterBar label="Incident">
          {INCIDENT_PILLS.map((pill) => (
            <Button
              key={pill.id}
              variant="chip"
              aria-pressed={isIncidentPillPressed(pill, filters)}
              onClick={() => {
                if (
                  pill.incidentType === undefined &&
                  pill.status === undefined
                ) {
                  applyPatch({ clearIncident: true });
                  return;
                }
                if (pill.incidentType !== undefined) {
                  applyPatch({ incidentType: pill.incidentType });
                  return;
                }
                applyPatch({ status: "ok" });
              }}
            >
              {pill.label}
            </Button>
          ))}
        </FilterBar>
      </div>

      {catalog.isError ? (
        <Banner
          tone="error"
          className="mt-4"
          action={
            <Button variant="secondary" onClick={() => void catalog.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load bakeries. Branch filters need the catalog.
        </Banner>
      ) : null}

      {list.isError ? (
        <Banner
          tone="error"
          className="mt-4"
          action={
            <Button variant="secondary" onClick={() => void list.refetch()}>
              Retry
            </Button>
          }
        >
          {list.error.message}
        </Banner>
      ) : null}

      {list.isPending && list.data === undefined ? <ListSkeleton /> : null}

      {list.data !== undefined && fridges.length === 0 && !list.isError ? (
        <EmptyList filtered={hasAdditiveListFilter(filters)} />
      ) : null}

      {fridges.length > 0 ? (
        <ResponsiveList
          className="mt-4"
          items={fridges}
          getKey={(fridge) => fridge.fridgeKey}
          rowTo={(fridge) =>
            fridgeDetailPath(fridge.fridgeKey, filters.threshold)
          }
          rowClassName={(fridge) => STATUS_SURFACE[fridge.status]}
          renderCard={(fridge) => (
            <FridgeSummaryCard
              fridge={fridge}
              to={fridgeDetailPath(fridge.fridgeKey, filters.threshold)}
            />
          )}
          columns={[
            {
              key: "fridge",
              header: "Fridge",
              render: (fridge) => (
                <div>
                  <p className="text-sm text-muted">{fridge.branch}</p>
                  <p className="font-medium">{fridge.fridge}</p>
                </div>
              ),
            },
            {
              key: "temp",
              header: "Peak / now",
              render: (fridge) =>
                formatPeakAndLatest(fridge.peakTempC, fridge.latestTempC),
            },
            {
              key: "when",
              header: "Recorded",
              render: (fridge) => formatRecordedAt(fridge.latestRecordedAt),
            },
            {
              key: "counts",
              header: "Incidents",
              render: (fridge) => <FridgeIncidentBadges fridge={fridge} />,
            },
          ]}
        />
      ) : null}

      {total > 0 ? (
        <Pager
          page={page}
          pageCount={pageCount}
          total={total}
          limit={limit}
          onPage={(next) => applyPatch({ page: next })}
        />
      ) : null}
    </PageShell>
  );
}

function isIncidentPillPressed(
  pill: (typeof INCIDENT_PILLS)[number],
  filters: ReturnType<typeof parseDashboardSearch>,
): boolean {
  if (pill.incidentType !== undefined) {
    return filters.incidentType === pill.incidentType;
  }
  if (pill.status === "ok") {
    return filters.status === "ok";
  }
  return filters.incidentType === undefined && filters.status === undefined;
}

function listSubtitle(loading: boolean, total: number): string {
  if (loading) {
    return "Loading fridges…";
  }
  if (total === 1) {
    return "1 fridge";
  }
  return `${String(total)} fridges`;
}

function ListSkeleton(): ReactElement {
  return (
    <div className="mt-4 flex flex-col gap-3" aria-hidden>
      {["a", "b", "c"].map((key) => (
        <Card key={key}>
          <CardBody>
            <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
            <div className="mt-2 h-5 w-1/2 animate-pulse rounded bg-border" />
            <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-border" />
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

function EmptyList({ filtered }: { filtered: boolean }): ReactElement {
  if (filtered) {
    return (
      <p className="mt-4 text-sm text-muted">No fridges match these filters.</p>
    );
  }
  return (
    <p className="mt-4 text-sm text-muted">
      No readings yet.{" "}
      <Link className="font-medium text-accent" to="/upload">
        Upload
      </Link>{" "}
      a weekly file, or seed the demo from the project README.
    </p>
  );
}

function Pager({
  page,
  pageCount,
  total,
  limit,
  onPage,
}: {
  page: number;
  pageCount: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
}): ReactElement {
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="print-hidden mt-4 flex items-center justify-between gap-3">
      <p className="text-sm tabular-nums text-muted">
        {from}–{to} of {total}
      </p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          disabled={page >= pageCount}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
