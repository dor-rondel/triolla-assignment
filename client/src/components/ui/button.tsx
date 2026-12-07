import type { ReactElement, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "chip";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
};

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent/90 disabled:bg-accent/50",
  secondary:
    "border border-border bg-surface-raised text-fg hover:bg-surface disabled:opacity-50",
  ghost: "text-fg hover:bg-surface disabled:opacity-50",
  chip: "shrink-0 whitespace-nowrap border border-border bg-surface-raised text-fg hover:bg-surface aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-accent",
};

/**
 * Touch-sized button. Defaults to `type="button"` so it cannot submit a form by accident.
 *
 * @param props.variant - Visual style
 */
export function Button({
  variant = "primary",
  className,
  type = "button",
  children,
  ...rest
}: ButtonProps): ReactElement {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium transition-colors",
        VARIANT_CLASS[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
