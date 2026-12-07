import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type ContainerProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Centered content column with phone-safe horizontal padding.
 *
 * @param props.children - Page body
 * @param props.className - Extra classes on the wrapper
 */
export function Container({
  children,
  className,
}: ContainerProps): ReactElement {
  return (
    <div className={cn("mx-auto w-full max-w-3xl px-4 sm:px-6", className)}>
      {children}
    </div>
  );
}
