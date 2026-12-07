import { useEffect, useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { Banner } from "../components/ui/banner";
import { Button } from "../components/ui/button";
import { Card, CardBody } from "../components/ui/card";
import { FilterBar } from "../components/ui/filter-bar";
import { PageShell } from "../components/ui/page-shell";
import { SectionHeading } from "../components/ui/section-heading";
import { StatusBadge } from "../components/ui/status-badge";

/**
 * Dashboard placeholder. Real list, filters, and paging land in a later PR.
 */
export function DashboardPage(): ReactElement {
  const [health, setHealth] = useState("Checking API…");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal })
      .then((response) => response.json())
      .then((data: { ok?: boolean }) => {
        setHealth(data.ok ? "API ok" : "API down");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setHealth("API down");
      });
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <PageShell title="Fridges">
      <SectionHeading
        title="Triage"
        subtitle="Sustained first. Filters and cards come next."
      />
      <FilterBar label="Incident" className="mt-4">
        <Button variant="chip" aria-pressed>
          All
        </Button>
        <Button variant="chip">Sustained</Button>
        <Button variant="chip">Gaps</Button>
        <Button variant="chip">Sensor ERR</Button>
        <Button variant="chip">Door-open</Button>
        <Button variant="chip">Healthy</Button>
      </FilterBar>
      {health === "API down" ? (
        <Banner tone="error" className="mt-4">
          {health}
        </Banner>
      ) : (
        <p className="mt-4 text-sm text-muted">{health}</p>
      )}
      <Card status="ok" className="mt-4">
        <CardBody className="flex items-center justify-between gap-3">
          <div>
            <p className="font-medium">Example card</p>
            <p className="text-sm text-muted">
              Tint follows StatusBadge tokens
            </p>
          </div>
          <StatusBadge status="ok" />
        </CardBody>
      </Card>
      <p className="mt-4 text-sm">
        <Link className="min-h-11 font-medium text-accent" to="/fridges/demo">
          Open sample fridge page
        </Link>
      </p>
    </PageShell>
  );
}
