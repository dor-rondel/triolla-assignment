import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type DataRowColumn<T> = {
  key: string;
  header: string;
  className?: string;
  render: (item: T) => ReactNode;
};

export type ResponsiveListProps<T> = {
  items: readonly T[];
  columns: readonly DataRowColumn<T>[];
  getKey: (item: T) => string;
  renderCard: (item: T) => ReactNode;
  className?: string;
};

/**
 * Stacked cards below `md`, aligned columns from `md` up, from one data list.
 *
 * @param props.items - Row data (not mutated)
 * @param props.columns - Desktop headers and cells
 * @param props.renderCard - Mobile card for one item
 */
export function ResponsiveList<T>({
  items,
  columns,
  getKey,
  renderCard,
  className,
}: ResponsiveListProps<T>): ReactElement {
  return (
    <div className={className}>
      <div className="flex flex-col gap-3 md:hidden">
        {items.map((item) => (
          <div key={getKey(item)}>{renderCard(item)}</div>
        ))}
      </div>
      <div className="hidden md:block">
        <div
          className="grid gap-x-4 border-b border-border px-4 py-2 text-xs font-medium text-muted"
          style={{
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
          }}
        >
          {columns.map((column) => (
            <div key={column.key} className={column.className}>
              {column.header}
            </div>
          ))}
        </div>
        {items.map((item) => (
          <DataRow
            key={getKey(item)}
            columns={columns.length}
            className="border-b border-border"
          >
            {columns.map((column) => (
              <div
                key={column.key}
                className={cn("min-w-0 tabular-nums", column.className)}
              >
                {column.render(item)}
              </div>
            ))}
          </DataRow>
        ))}
      </div>
    </div>
  );
}

export type DataRowProps = {
  children: ReactNode;
  columns: number;
  className?: string;
};

/**
 * One aligned multi-column row (desktop list).
 *
 * @param props.columns - Grid track count; must match children
 */
export function DataRow({
  children,
  columns,
  className,
}: DataRowProps): ReactElement {
  return (
    <div
      className={cn("grid items-center gap-x-4 px-4 py-3", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  );
}
