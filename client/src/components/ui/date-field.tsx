import type { InputHTMLAttributes, ReactElement } from "react";
import { cn } from "../../lib/cn";

export type DateFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  label: string;
};

/**
 * Native date input with a visible label. Empty means “no bound” for list filters.
 *
 * @param props.label - Accessible and visible name
 */
export function DateField({
  label,
  id,
  className,
  ...rest
}: DateFieldProps): ReactElement {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-fg">
      {label}
      <input
        id={inputId}
        type="date"
        className={cn(
          "min-h-11 w-full rounded-lg border border-border bg-surface-raised px-3 text-base font-normal tabular-nums",
          className,
        )}
        {...rest}
      />
    </label>
  );
}
