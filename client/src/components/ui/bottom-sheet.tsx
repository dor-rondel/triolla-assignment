import { useEffect, type ReactElement, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Button } from "./button";

export type BottomSheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
};

/**
 * Phone drawer for confirmations and extra filters. Closed via backdrop, Close, or Escape.
 *
 * @param props.open - When false, nothing is rendered
 * @param props.onClose - Backdrop, Close, and overlay click
 */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
  className,
}: BottomSheetProps): ReactElement | null {
  useEffect(() => {
    if (!open) {
      return;
    }
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 print-hidden">
      <button
        type="button"
        aria-label="Dismiss"
        className="absolute inset-0 bg-fg/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bottom-sheet-title"
        className={cn(
          "absolute inset-x-0 bottom-0 rounded-t-2xl border border-border bg-surface-raised pb-safe shadow-lg",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 id="bottom-sheet-title" className="text-lg font-semibold">
            {title}
          </h2>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="px-4 py-4">{children}</div>
      </div>
    </div>
  );
}
