export interface HardwareInfo {
  gpu_name: string;
  driver_version: string;
  cuda_version: string;
  total_vram_mb: number;
  cpu: string;
  os: string;
  python_version: string;
  torch_version: string;
  transformers_version: string;
}

export interface RunMetrics {
  load_time_s?: number;
  time_to_first_token_s?: number;
  throughput_tokens_per_s?: number;
  total_generation_time_s?: number;
  output_tokens?: number;
  perplexity?: number;
  peak_vram_mb?: number;
}

export interface VramSample {
  t: number;
  vram_mb: number;
  phase: "loading" | "inference" | string;
}

export type RunStatus = "success" | "error";

export interface BenchmarkRun {
  run_id: string;
  timestamp: string;
  model_id: string;
  model_family: string;
  quantization: string;
  status: RunStatus;
  error: string | null;
  metrics: RunMetrics;
  vram_timeseries: VramSample[];
}

export interface ResultsFile {
  generated_at: string | null;
  hardware: HardwareInfo | null;
  runs: BenchmarkRun[];
}

export function isResultsFile(data: unknown): data is ResultsFile {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Record<string, unknown>;
  return Array.isArray(d.runs);
}
