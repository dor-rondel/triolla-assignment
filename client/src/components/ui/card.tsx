import type { ReactElement, ReactNode } from "react";
import type { FridgeStatus } from "../../types/fridge";
import { cn } from "../../lib/cn";

export type CardProps = {
  children: ReactNode;
  className?: string;
  status?: FridgeStatus;
};

const STATUS_SURFACE: Record<FridgeStatus, string> = {
  critical: "bg-critical/10",
  warning: "bg-warning/10",
  info: "bg-info/10",
  ok: "bg-ok/10",
};

/**
 * Raised surface. Optional `status` tints from the same tokens as `StatusBadge`.
 *
 * @param props.status - When set, background encodes triage at a glance
 */
export function Card({ children, className, status }: CardProps): ReactElement {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border shadow-sm",
        status === undefined ? "bg-surface-raised" : STATUS_SURFACE[status],
        className,
      )}
    >
      {children}
    </div>
  );
}

export type CardSectionProps = {
  children: ReactNode;
  className?: string;
};

/**
 * @param props.children - Title row
 */
export function CardHeader({
  children,
  className,
}: CardSectionProps): ReactElement {
  return (
    <div className={cn("border-b border-border px-4 py-3", className)}>
      {children}
    </div>
  );
}

/**
 * @param props.children - Main card content
 */
export function CardBody({
  children,
  className,
}: CardSectionProps): ReactElement {
  return <div className={cn("px-4 py-3", className)}>{children}</div>;
}

/**
 * @param props.children - Actions or meta
 */
export function CardFooter({
  children,
  className,
}: CardSectionProps): ReactElement {
  return (
    <div className={cn("border-t border-border px-4 py-3", className)}>
      {children}
    </div>
  );
}
