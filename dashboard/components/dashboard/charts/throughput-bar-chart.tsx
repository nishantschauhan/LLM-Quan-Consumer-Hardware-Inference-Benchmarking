"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { BenchmarkRun } from "@/lib/types";
import { throughputByModelAndQuant } from "@/lib/analysis";
import { buildColorScale, CHART_AXIS, CHART_GRIDLINE, CHART_MUTED } from "@/lib/chart-colors";
import { QUANT_ORDER, sortByCanonicalOrder } from "@/lib/order";
import { EmptyChart } from "@/components/dashboard/charts/accuracy-efficiency-scatter";

interface Props {
  runs: BenchmarkRun[];
}

export function ThroughputBarChart({ runs }: Props) {
  const rows = throughputByModelAndQuant(runs);
  const quantKeys = sortByCanonicalOrder(
    Array.from(new Set(runs.filter((r) => r.status === "success").map((r) => r.quantization))),
    QUANT_ORDER
  );
  const colorScale = buildColorScale(quantKeys);

  if (rows.length === 0) {
    return <EmptyChart message="No successful runs to compare yet." />;
  }

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 0 }} barCategoryGap="20%" barGap={2}>
        <CartesianGrid stroke={CHART_GRIDLINE} vertical={false} />
        <XAxis
          dataKey="model"
          tick={{ fontSize: 11, fill: CHART_MUTED }}
          stroke={CHART_AXIS}
          tickLine={false}
          axisLine={{ stroke: CHART_AXIS }}
        />
        <YAxis
          tick={{ fontSize: 11, fill: CHART_MUTED }}
          stroke={CHART_AXIS}
          tickLine={false}
          axisLine={{ stroke: CHART_AXIS }}
          label={{ value: "Throughput (tok/s)", angle: -90, position: "insideLeft", fontSize: 11, fill: CHART_MUTED }}
        />
        <Tooltip
          cursor={{ fill: "var(--chart-gridline)", opacity: 0.4 }}
          contentStyle={{
            background: "hsl(var(--popover))",
            border: "1px solid hsl(var(--border))",
            borderRadius: 6,
            fontSize: 12,
          }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {quantKeys.map((quant) => (
          <Bar key={quant} dataKey={quant} name={quant} fill={colorScale.get(quant)} radius={[4, 4, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
