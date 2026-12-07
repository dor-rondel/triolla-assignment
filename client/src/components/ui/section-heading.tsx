import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
};

/**
 * Section title with optional count/subtitle and a right-aligned action.
 *
 * @param props.title - Visible heading
 * @param props.subtitle - Count or helper text
 * @param props.action - e.g. a Button
 */
export function SectionHeading({
  title,
  subtitle,
  action,
  className,
}: SectionHeadingProps): ReactElement {
  return (
    <div
      className={cn(
        "flex min-h-11 items-start justify-between gap-3",
        className,
      )}
    >
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {subtitle !== undefined ? (
          <p className="mt-0.5 text-sm text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
