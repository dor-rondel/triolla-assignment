import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type FilterBarProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * Wrapping filter pills. Chips stay full-size; the row wraps on a phone instead of scrolling.
 *
 * @param props.label - Accessible name for the row
 * @param props.children - Usually `Button variant="chip"`
 */
export function FilterBar({
  label,
  children,
  className,
}: FilterBarProps): ReactElement {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className={cn("flex flex-wrap gap-2", className)}
    >
      {children}
    </div>
  );
}
