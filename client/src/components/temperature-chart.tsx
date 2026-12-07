import type { ReactElement } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRecordedAt, formatTempC } from "../lib/format";
import type { ChartPoint } from "../lib/fridge-metrics";

export type TemperatureChartProps = {
  points: readonly ChartPoint[];
  threshold: number;
};

/**
 * Window series with a threshold reference. `ERR` samples are `null` so the
 * line gaps instead of dropping to `0°C`.
 *
 * @param props.points - Chart rows from {@link toChartPoints}
 * @param props.threshold - Celsius cutoff drawn as a dashed line
 */
export function TemperatureChart({
  points,
  threshold,
}: TemperatureChartProps): ReactElement {
  return (
    <div
      className="h-64 w-full sm:h-80"
      role="img"
      aria-label="Temperature over time"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={[...points]}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="recordedAt"
            tickFormatter={formatAxisTime}
            minTickGap={28}
            tick={{ fill: "var(--color-muted)", fontSize: 11 }}
          />
          <YAxis
            domain={["auto", "auto"]}
            tickFormatter={(value: number) => value.toFixed(1)}
            width={44}
            tick={{ fill: "var(--color-muted)", fontSize: 11 }}
            className="tabular-nums"
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || payload === undefined || payload.length === 0) {
                return null;
              }
              const point = payload[0]?.payload as ChartPoint | undefined;
              if (point === undefined) {
                return null;
              }
              return (
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-sm shadow-sm">
                  <p className="tabular-nums text-muted">
                    {formatRecordedAt(point.recordedAt)}
                  </p>
                  <p className="mt-0.5 font-medium tabular-nums">
                    {point.isError || point.tempC === null
                      ? "ERR"
                      : formatTempC(point.tempC)}
                  </p>
                </div>
              );
            }}
          />
          <ReferenceLine
            y={threshold}
            stroke="var(--color-critical)"
            strokeDasharray="4 4"
            label={{
              value: `${threshold.toFixed(1)}°C`,
              fill: "var(--color-critical)",
              fontSize: 11,
              position: "insideTopRight",
            }}
          />
          <Line
            type="linear"
            dataKey="tempC"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatAxisTime(recordedAt: string): string {
  return recordedAt.slice(5, 16).replace("T", " ");
}
