import type { ReactElement, ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { cn } from "../../lib/cn";
import { Container } from "./container";

export type PageShellProps = {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
};

const NAV_CLASS =
  "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted hover:text-fg";
const NAV_ACTIVE = "text-fg bg-surface";

/**
 * Sticky header + padded main. Nav is hidden when printing.
 *
 * @param props.title - Document heading (bakery name / page)
 * @param props.actions - Header slot (demo reset later)
 */
export function PageShell({
  title,
  actions,
  children,
}: PageShellProps): ReactElement {
  return (
    <div className="flex min-h-dvh flex-col pb-safe">
      <header className="print-hidden sticky top-0 z-40 border-b border-border bg-surface-raised/95 pt-safe backdrop-blur">
        <Container className="flex min-h-14 items-center justify-between gap-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium uppercase tracking-wide text-muted">
              Squanchy Bakery
            </p>
            <h1 className="truncate text-lg font-semibold tracking-tight">
              {title}
            </h1>
          </div>
          <nav
            className="flex shrink-0 items-center gap-1"
            aria-label="Primary"
          >
            <NavLink
              to="/"
              className={({ isActive }) =>
                cn(NAV_CLASS, isActive && NAV_ACTIVE)
              }
              end
            >
              Fridges
            </NavLink>
            <NavLink
              to="/upload"
              className={({ isActive }) =>
                cn(NAV_CLASS, isActive && NAV_ACTIVE)
              }
            >
              Upload
            </NavLink>
            {actions}
          </nav>
        </Container>
      </header>
      <main className="flex-1 py-4">
        <Container>{children}</Container>
      </main>
    </div>
  );
}
