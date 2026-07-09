"use client";

import * as React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { BenchmarkRun } from "@/lib/types";
import { hardwareLoadSeries } from "@/lib/analysis";
import { CHART_AXIS, CHART_GRIDLINE, CHART_MUTED } from "@/lib/chart-colors";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyChart } from "@/components/dashboard/charts/accuracy-efficiency-scatter";

interface Props {
  runs: BenchmarkRun[];
}

export function VramLoadChart({ runs }: Props) {
  const runsWithSeries = runs.filter((r) => r.vram_timeseries.length > 0);
  const [selectedId, setSelectedId] = React.useState<string | undefined>(runsWithSeries[0]?.run_id);

  React.useEffect(() => {
    if (!runsWithSeries.find((r) => r.run_id === selectedId)) {
      setSelectedId(runsWithSeries[0]?.run_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs]);

  if (runsWithSeries.length === 0) {
    return <EmptyChart message="No VRAM telemetry recorded for these runs yet." />;
  }

  const run = runsWithSeries.find((r) => r.run_id === selectedId) ?? runsWithSeries[0];
  const series = hardwareLoadSeries(run);
  const loadingEnd = series.filter((s) => s.phase === "loading").at(-1)?.t ?? 0;

  return (
    <div className="space-y-3">
      <Select value={run.run_id} onValueChange={setSelectedId}>
        <SelectTrigger className="w-full sm:w-[340px]">
          <SelectValue placeholder="Select a run" />
        </SelectTrigger>
        <SelectContent>
          {runsWithSeries.map((r) => (
            <SelectItem key={r.run_id} value={r.run_id}>
              {r.model_id.split("/").pop()} · {r.quantization}
              {r.status === "error" ? " (error)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={series} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={CHART_GRIDLINE} vertical={false} />
          {loadingEnd > 0 && (
            <ReferenceArea x1={0} x2={loadingEnd} fill="var(--chart-1)" fillOpacity={0.08} strokeOpacity={0} />
          )}
          <XAxis
            dataKey="t"
            type="number"
            tick={{ fontSize: 11, fill: CHART_MUTED }}
            stroke={CHART_AXIS}
            tickLine={false}
            axisLine={{ stroke: CHART_AXIS }}
            label={{ value: "Time (s)", position: "insideBottom", offset: -4, fontSize: 11, fill: CHART_MUTED }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: CHART_MUTED }}
            stroke={CHART_AXIS}
            tickLine={false}
            axisLine={{ stroke: CHART_AXIS }}
            label={{ value: "VRAM (MB)", angle: -90, position: "insideLeft", fontSize: 11, fill: CHART_MUTED }}
          />
          <Tooltip
            formatter={(value: number, _name, item) => [`${value.toFixed(0)} MB`, item.payload.phase]}
            labelFormatter={(t) => `t = ${t}s`}
            contentStyle={{
              background: "hsl(var(--popover))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 6,
              fontSize: 12,
            }}
          />
          <Line type="monotone" dataKey="vram_mb" stroke="var(--chart-1)" strokeWidth={2} dot={false} name="VRAM" />
        </LineChart>
      </ResponsiveContainer>
      <p className="text-xs text-muted-foreground">
        Shaded region = model loading phase (0–{loadingEnd.toFixed(1)}s); unshaded = inference.
      </p>
    </div>
  );
}
