import { AlertTriangle, CheckCircle2 } from "lucide-react";

import type { BenchmarkRun } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  runs: BenchmarkRun[];
}

function fmt(n: number | undefined, digits = 1, suffix = ""): string {
  return n === undefined ? "—" : `${n.toFixed(digits)}${suffix}`;
}

export function RunTable({ runs }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>All Runs ({runs.length})</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Model</th>
                <th className="py-2 pr-4 font-medium">Quant</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 text-right font-medium">Tok/s</th>
                <th className="py-2 pr-4 text-right font-medium">TTFT (s)</th>
                <th className="py-2 pr-4 text-right font-medium">Peak VRAM</th>
                <th className="py-2 pr-4 text-right font-medium" title="Perplexity on the WikiText-2 subset - lower is better">
                  Quality Score
                </th>
                <th className="py-2 pr-2 text-right font-medium">Load (s)</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.run_id} className="border-b border-border/60 last:border-0 hover:bg-accent/40">
                  <td className="py-2 pr-4">
                    <div className="font-medium">{r.model_id.split("/").pop()}</div>
                    <div className="text-xs text-muted-foreground">{r.model_family}</div>
                  </td>
                  <td className="py-2 pr-4">
                    <Badge variant="outline">{r.quantization}</Badge>
                  </td>
                  <td className="py-2 pr-4">
                    {r.status === "success" ? (
                      <span className="inline-flex items-center gap-1 text-xs text-success">
                        <CheckCircle2 className="h-3.5 w-3.5" /> success
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 text-xs text-destructive"
                        title={r.error ?? undefined}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> {r.error ?? "error"}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {fmt(r.metrics.throughput_tokens_per_s)}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {fmt(r.metrics.time_to_first_token_s, 3)}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {fmt(r.metrics.peak_vram_mb, 0, " MB")}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{fmt(r.metrics.perplexity, 2)}</td>
                  <td className="py-2 pr-2 text-right tabular-nums">{fmt(r.metrics.load_time_s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
