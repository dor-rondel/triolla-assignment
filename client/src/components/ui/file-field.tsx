import type { InputHTMLAttributes, ReactElement } from "react";
import { cn } from "../../lib/cn";

export type FileFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  label: string;
  hint?: string;
  error?: string;
};

/**
 * File picker for logger dumps. Defaults to CSV/Excel; slots stay optional unless the parent requires a file.
 *
 * @param props.label - Fridge + logger id
 * @param props.hint - Optional helper (empty slots are skipped)
 * @param props.error - Inline validation message
 */
export function FileField({
  label,
  hint,
  error,
  id,
  className,
  ...rest
}: FileFieldProps): ReactElement {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  const errorId = `${inputId}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <input
        id={inputId}
        type="file"
        accept=".csv,.xlsx,.xls"
        aria-invalid={error !== undefined}
        aria-describedby={error !== undefined ? errorId : undefined}
        className={cn(
          "min-h-11 w-full rounded-lg border bg-surface-raised px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent/10 file:px-3 file:py-1 file:text-sm file:font-medium file:text-accent",
          error === undefined ? "border-border" : "border-critical",
          className,
        )}
        {...rest}
      />
      {error !== undefined ? (
        <p id={errorId} className="text-xs text-critical">
          {error}
        </p>
      ) : null}
      {hint !== undefined && error === undefined ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
