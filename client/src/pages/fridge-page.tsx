import type { ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { MetricTile } from "../components/ui/metric-tile";
import { PageShell } from "../components/ui/page-shell";
import { SectionHeading } from "../components/ui/section-heading";

/**
 * Fridge detail placeholder. Chart and readings load in a later PR.
 */
export function FridgePage(): ReactElement {
  const { fridgeKey } = useParams();
  const decoded =
    fridgeKey === undefined ? "unknown" : decodeURIComponent(fridgeKey);

  return (
    <PageShell title="Fridge">
      <SectionHeading
        title={decoded}
        subtitle="Chart and incidents will load here"
        action={
          <Link
            className="inline-flex min-h-11 items-center text-sm font-medium text-accent"
            to="/"
          >
            Back
          </Link>
        }
      />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <MetricTile label="Peak" value="—" />
        <MetricTile label="Worst sustained" value="—" />
      </div>
    </PageShell>
  );
}
