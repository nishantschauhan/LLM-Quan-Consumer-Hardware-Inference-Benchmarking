import type { BenchmarkRun, HardwareInfo, ResultsFile } from "@/lib/types";

export function successfulRuns(runs: BenchmarkRun[]): BenchmarkRun[] {
  return runs.filter((r) => r.status === "success");
}

export function modelFamilies(runs: BenchmarkRun[]): string[] {
  return Array.from(new Set(runs.map((r) => r.model_family))).sort();
}

export function quantLevels(runs: BenchmarkRun[]): string[] {
  return Array.from(new Set(runs.map((r) => r.quantization)));
}

export function filterRuns(runs: BenchmarkRun[], family: string | "all"): BenchmarkRun[] {
  if (family === "all") return runs;
  return runs.filter((r) => r.model_family === family);
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export interface Finding {
  label: string;
  value: string;
  detail: string;
}

/** Every finding here is derived live from whatever runs are in the loaded results.json. */
export function computeFindings(runs: BenchmarkRun[], hardware: HardwareInfo | null): Finding[] {
  const ok = successfulRuns(runs);
  const findings: Finding[] = [];

  if (ok.length === 0) {
    return findings;
  }

  // Best model that fits in the tested GPU's VRAM, ranked by lowest perplexity.
  const vramBudget = hardware?.total_vram_mb ?? Math.max(...ok.map((r) => r.metrics.peak_vram_mb ?? Infinity));
  const budgetGb = Math.round(vramBudget / 1024);
  const fitsInBudget = ok
    .filter((r) => (r.metrics.peak_vram_mb ?? Infinity) <= vramBudget)
    .filter((r) => r.metrics.perplexity !== undefined)
    .sort((a, b) => (a.metrics.perplexity ?? Infinity) - (b.metrics.perplexity ?? Infinity));
  if (fitsInBudget[0]) {
    const r = fitsInBudget[0];
    findings.push({
      label: `Best Model for ${budgetGb}GB VRAM`,
      value: `${r.model_id.split("/").pop()} (${r.quantization})`,
      detail: `Lowest perplexity (${r.metrics.perplexity?.toFixed(2)}) among runs fitting in ${budgetGb}GB - peak ${r.metrics.peak_vram_mb?.toFixed(0)}MB`,
    });
  }

  // Fastest quantization engine, by mean throughput across all successful runs.
  const byQuant = new Map<string, number[]>();
  for (const r of ok) {
    if (r.metrics.throughput_tokens_per_s === undefined) continue;
    const arr = byQuant.get(r.quantization) ?? [];
    arr.push(r.metrics.throughput_tokens_per_s);
    byQuant.set(r.quantization, arr);
  }
  let fastestQuant: [string, number] | null = null;
  for (const [quant, values] of byQuant) {
    const mean = avg(values);
    if (!fastestQuant || mean > fastestQuant[1]) fastestQuant = [quant, mean];
  }
  if (fastestQuant) {
    findings.push({
      label: "Fastest Quantization Engine",
      value: fastestQuant[0],
      detail: `${fastestQuant[1].toFixed(1)} tok/s average across ${byQuant.get(fastestQuant[0])!.length} run(s)`,
    });
  }

  // Most accurate model overall (lowest perplexity, any config).
  const mostAccurate = [...ok]
    .filter((r) => r.metrics.perplexity !== undefined)
    .sort((a, b) => (a.metrics.perplexity ?? Infinity) - (b.metrics.perplexity ?? Infinity))[0];
  if (mostAccurate) {
    findings.push({
      label: "Most Accurate Configuration",
      value: `${mostAccurate.model_id.split("/").pop()} (${mostAccurate.quantization})`,
      detail: `Perplexity ${mostAccurate.metrics.perplexity?.toFixed(2)} on the WikiText-2 subset`,
    });
  }

  // Single fastest run overall.
  const fastestRun = [...ok]
    .filter((r) => r.metrics.throughput_tokens_per_s !== undefined)
    .sort((a, b) => (b.metrics.throughput_tokens_per_s ?? 0) - (a.metrics.throughput_tokens_per_s ?? 0))[0];
  if (fastestRun) {
    findings.push({
      label: "Highest Raw Throughput",
      value: `${fastestRun.metrics.throughput_tokens_per_s?.toFixed(1)} tok/s`,
      detail: `${fastestRun.model_id.split("/").pop()} at ${fastestRun.quantization}`,
    });
  }

  const failed = runs.length - ok.length;
  if (failed > 0) {
    findings.push({
      label: "Failed Runs",
      value: `${failed} of ${runs.length}`,
      detail: "See the run table for OOM / error details per configuration",
    });
  }

  return findings;
}

export interface ScatterPoint {
  runId: string;
  label: string;
  model_family: string;
  quantization: string;
  vram_mb: number;
  perplexity: number;
}

export function accuracyEfficiencyPoints(runs: BenchmarkRun[]): ScatterPoint[] {
  return successfulRuns(runs)
    .filter((r) => r.metrics.peak_vram_mb !== undefined && r.metrics.perplexity !== undefined)
    .map((r) => ({
      runId: r.run_id,
      label: `${r.model_id.split("/").pop()} · ${r.quantization}`,
      model_family: r.model_family,
      quantization: r.quantization,
      vram_mb: r.metrics.peak_vram_mb!,
      perplexity: r.metrics.perplexity!,
    }));
}

export interface ThroughputBar {
  model: string;
  [quant: string]: number | string;
}

export function throughputByModelAndQuant(runs: BenchmarkRun[]): ThroughputBar[] {
  const ok = successfulRuns(runs);
  const models = Array.from(new Set(ok.map((r) => r.model_id)));
  return models.map((model) => {
    const row: ThroughputBar = { model: model.split("/").pop() ?? model };
    for (const r of ok.filter((x) => x.model_id === model)) {
      row[r.quantization] = r.metrics.throughput_tokens_per_s ?? 0;
    }
    return row;
  });
}

export function hardwareLoadSeries(run: BenchmarkRun) {
  return run.vram_timeseries.map((s) => ({
    t: Number(s.t.toFixed(2)),
    vram_mb: s.vram_mb,
    phase: s.phase,
  }));
}

export function resultsAge(data: ResultsFile | null): string | null {
  if (!data?.generated_at) return null;
  try {
    return new Date(data.generated_at).toLocaleString();
  } catch {
    return data.generated_at;
  }
}
