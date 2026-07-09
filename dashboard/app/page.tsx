"use client";

import * as React from "react";
import { FileJson, Loader2 } from "lucide-react";

import { useResults } from "@/lib/results-store";
import { filterRuns, modelFamilies } from "@/lib/analysis";
import { Sidebar } from "@/components/dashboard/sidebar";
import { HardwareCard } from "@/components/dashboard/hardware-card";
import { KeyFindings } from "@/components/dashboard/key-findings";
import { RunTable } from "@/components/dashboard/run-table";
import { FileImport } from "@/components/dashboard/file-import";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { AccuracyEfficiencyScatter } from "@/components/dashboard/charts/accuracy-efficiency-scatter";
import { ThroughputBarChart } from "@/components/dashboard/charts/throughput-bar-chart";
import { VramLoadChart } from "@/components/dashboard/charts/vram-load-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  const { data, status } = useResults();
  const [family, setFamily] = React.useState<string>("all");

  const allRuns = React.useMemo(() => data?.runs ?? [], [data]);
  const families = modelFamilies(allRuns);
  const filtered = filterRuns(allRuns, family);

  const countByFamily = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const r of allRuns) m.set(r.model_family, (m.get(r.model_family) ?? 0) + 1);
    return m;
  }, [allRuns]);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        families={families}
        selected={family}
        onSelect={setFamily}
        countByFamily={countByFamily}
        totalRuns={allRuns.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold leading-tight">Research Benchmark Dashboard</h1>
            <p className="text-xs text-muted-foreground">
              Performance Evaluation of Open-Source LLMs on Consumer Hardware
            </p>
          </div>
          <div className="flex items-center gap-2">
            <FileImport />
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 space-y-6 px-6 py-6">
          {status === "loading" && (
            <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading results...
            </div>
          )}

          {status === "empty" && (
            <Card className="mx-auto max-w-lg">
              <CardHeader className="items-center text-center">
                <FileJson className="mb-2 h-8 w-8 text-muted-foreground" />
                <CardTitle>No benchmark data loaded</CardTitle>
                <CardDescription>
                  Run <code className="text-foreground">python -m benchmark.runner</code> to generate a
                  results.json, then import it above - or drop your own file.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center pt-0">
                <FileImport />
              </CardContent>
            </Card>
          )}

          {status === "error" && (
            <Card className="mx-auto max-w-lg border-destructive/40">
              <CardHeader>
                <CardTitle className="text-destructive">Couldn&apos;t read that file</CardTitle>
                <CardDescription>
                  Make sure it&apos;s a results.json produced by the benchmarking engine.
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {status === "ready" && data && (
            <>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <div className="xl:col-span-1">
                  <HardwareCard hardware={data.hardware} />
                </div>
                <div className="xl:col-span-2">
                  <KeyFindings runs={filtered} hardware={data.hardware} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Accuracy-Efficiency Frontier</CardTitle>
                    <CardDescription>Peak VRAM vs. perplexity, by quantization level</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <AccuracyEfficiencyScatter runs={filtered} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Throughput Comparison</CardTitle>
                    <CardDescription>Tokens per second by model and quantization</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ThroughputBarChart runs={filtered} />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Hardware Load</CardTitle>
                  <CardDescription>VRAM usage over time - model loading vs. inference</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <VramLoadChart runs={filtered} />
                </CardContent>
              </Card>

              <RunTable runs={filtered} />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
