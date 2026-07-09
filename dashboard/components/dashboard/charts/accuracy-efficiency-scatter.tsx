"use client";

import * as React from "react";
import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

import type { BenchmarkRun } from "@/lib/types";
import { accuracyEfficiencyPoints } from "@/lib/analysis";
import { buildColorScale, CHART_AXIS, CHART_GRIDLINE, CHART_MUTED } from "@/lib/chart-colors";
import { QUANT_ORDER, sortByCanonicalOrder } from "@/lib/order";

interface Props {
  runs: BenchmarkRun[];
}

function TooltipContent({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <div className="font-medium">{p.label}</div>
      <div className="mt-1 text-muted-foreground">
        VRAM: <span className="tabular-nums text-foreground">{p.vram_mb.toFixed(0)} MB</span>
      </div>
      <div className="text-muted-foreground">
        Perplexity: <span className="tabular-nums text-foreground">{p.perplexity.toFixed(2)}</span>
      </div>
    </div>
  );
}

export function AccuracyEfficiencyScatter({ runs }: Props) {
  const points = accuracyEfficiencyPoints(runs);
  const quantKeys = sortByCanonicalOrder(Array.from(new Set(points.map((p) => p.quantization))), QUANT_ORDER);
  const colorScale = buildColorScale(quantKeys);

  if (points.length === 0) {
    return <EmptyChart message="No successful runs with VRAM + perplexity data yet." />;
  }

  return (
    <ResponsiveContainer width="100%" height={320}>
      <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
        <CartesianGrid stroke={CHART_GRIDLINE} strokeDasharray="0" vertical={false} />
        <XAxis
          type="number"
          dataKey="vram_mb"
          name="Peak VRAM"
          unit=" MB"
          tick={{ fontSize: 11, fill: CHART_MUTED }}
          stroke={CHART_AXIS}
          tickLine={false}
          axisLine={{ stroke: CHART_AXIS }}
          label={{ value: "Peak VRAM (MB)", position: "insideBottom", offset: -4, fontSize: 11, fill: CHART_MUTED }}
        />
        <YAxis
          type="number"
          dataKey="perplexity"
          name="Perplexity"
          tick={{ fontSize: 11, fill: CHART_MUTED }}
          stroke={CHART_AXIS}
          tickLine={false}
          axisLine={{ stroke: CHART_AXIS }}
          label={{ value: "Perplexity (lower = better)", angle: -90, position: "insideLeft", fontSize: 11, fill: CHART_MUTED }}
        />
        <ZAxis range={[80, 80]} />
        <Tooltip content={<TooltipContent />} cursor={{ stroke: CHART_AXIS, strokeDasharray: "3 3" }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {quantKeys.map((quant) => (
          <Scatter
            key={quant}
            name={quant}
            data={points.filter((p) => p.quantization === quant)}
            fill={colorScale.get(quant)}
          />
        ))}
      </ScatterChart>
    </ResponsiveContainer>
  );
}

export function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[320px] items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
      {message}
    </div>
  );
}
