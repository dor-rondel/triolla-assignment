import type { ReactElement, SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
};

/**
 * Native select with a visible label. Options are passed as children.
 *
 * @param props.label - Accessible and visible name
 * @param props.error - Inline validation message
 */
export function Select({
  label,
  error,
  id,
  className,
  children,
  ...rest
}: SelectProps): ReactElement {
  const selectId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  const errorId = `${selectId}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error !== undefined}
        aria-describedby={error !== undefined ? errorId : undefined}
        className={cn(
          "min-h-11 w-full rounded-lg border bg-surface-raised px-3 text-base font-normal",
          error === undefined ? "border-border" : "border-critical",
          className,
        )}
        {...rest}
      >
        {children}
      </select>
      {error !== undefined ? (
        <p id={errorId} className="text-xs text-critical">
          {error}
        </p>
      ) : null}
    </div>
  );
}
