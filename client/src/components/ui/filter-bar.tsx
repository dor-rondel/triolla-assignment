import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type FilterBarProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * Horizontally scrolling filter pills on a phone.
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
      className={cn(
        "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}
