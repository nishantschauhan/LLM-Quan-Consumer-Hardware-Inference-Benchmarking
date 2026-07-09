import { Sparkles } from "lucide-react";

import type { BenchmarkRun, HardwareInfo } from "@/lib/types";
import { computeFindings } from "@/lib/analysis";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  runs: BenchmarkRun[];
  hardware: HardwareInfo | null;
}

export function KeyFindings({ runs, hardware }: Props) {
  const findings = computeFindings(runs, hardware);

  if (findings.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          Key Findings
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 pt-0 sm:grid-cols-2 xl:grid-cols-3">
        {findings.map((f) => (
          <div key={f.label} className="rounded-md border border-border bg-secondary/40 p-3">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{f.label}</div>
            <div className="mt-1 text-lg font-semibold leading-tight">{f.value}</div>
            <div className="mt-1 text-xs text-muted-foreground">{f.detail}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
