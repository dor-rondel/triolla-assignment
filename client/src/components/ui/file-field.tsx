import type { InputHTMLAttributes, ReactElement } from "react";
import { cn } from "../../lib/cn";

export type FileFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  label: string;
  hint?: string;
};

/**
 * File picker for logger dumps. Defaults to CSV/Excel; slots stay optional unless the parent requires a file.
 *
 * @param props.label - Fridge + logger id
 * @param props.hint - Optional helper (e.g. skipped / error)
 */
export function FileField({
  label,
  hint,
  id,
  className,
  ...rest
}: FileFieldProps): ReactElement {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <input
        id={inputId}
        type="file"
        accept=".csv,.xlsx,.xls"
        className={cn(
          "min-h-11 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent/10 file:px-3 file:py-1 file:text-sm file:font-medium file:text-accent",
          className,
        )}
        {...rest}
      />
      {hint !== undefined ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
