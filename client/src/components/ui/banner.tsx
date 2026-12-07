import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type BannerTone = "error" | "success" | "info";

export type BannerProps = {
  tone: BannerTone;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
};

const TONE_CLASS: Record<BannerTone, string> = {
  error: "border-critical/30 bg-critical/10 text-critical",
  success: "border-ok/30 bg-ok/10 text-ok",
  info: "border-info/30 bg-info/10 text-info",
};

/**
 * Inline status message (not a toast). Use for list/load/upload errors and success counts.
 *
 * @param props.tone - Semantic color from the theme tokens
 * @param props.action - Optional control (Retry) aligned to the right
 */
export function Banner({
  tone,
  children,
  action,
  className,
}: BannerProps): ReactElement {
  return (
    <div
      role="alert"
      className={cn(
        "flex min-h-11 items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
        TONE_CLASS[tone],
        className,
      )}
    >
      <div>{children}</div>
      {action}
    </div>
  );
}
