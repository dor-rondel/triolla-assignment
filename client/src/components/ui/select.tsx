import type { ReactElement, SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
};

/**
 * Native select with a visible label. Options are passed as children.
 *
 * @param props.label - Accessible and visible name
 */
export function Select({
  label,
  id,
  className,
  children,
  ...rest
}: SelectProps): ReactElement {
  const selectId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-fg">
      {label}
      <select
        id={selectId}
        className={cn(
          "min-h-11 w-full rounded-lg border border-border bg-surface-raised px-3 text-base font-normal",
          className,
        )}
        {...rest}
      >
        {children}
      </select>
    </label>
  );
}
