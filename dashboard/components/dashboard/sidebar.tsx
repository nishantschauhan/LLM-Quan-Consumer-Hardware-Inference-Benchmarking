"use client";

import { Layers, LineChart } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface Props {
  families: string[];
  selected: string;
  onSelect: (family: string) => void;
  countByFamily: Map<string, number>;
  totalRuns: number;
}

export function Sidebar({ families, selected, onSelect, countByFamily, totalRuns }: Props) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-card/40 px-4 py-5 lg:flex">
      <div className="flex items-center gap-2 px-1">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <LineChart className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold leading-tight">LLM Bench</div>
          <div className="text-[11px] text-muted-foreground">Consumer Hardware</div>
        </div>
      </div>

      <Separator className="my-4" />

      <div className="mb-2 flex items-center gap-1.5 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Layers className="h-3 w-3" />
        Model Family
      </div>
      <nav className="flex flex-col gap-0.5">
        <button
          onClick={() => onSelect("all")}
          className={cn(
            "flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm transition-colors",
            selected === "all"
              ? "bg-accent text-accent-foreground font-medium"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
          )}
        >
          All Families
          <Badge variant="secondary" className="tabular-nums">
            {totalRuns}
          </Badge>
        </button>
        {families.map((family) => (
          <button
            key={family}
            onClick={() => onSelect(family)}
            className={cn(
              "flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm transition-colors",
              selected === family
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            {family}
            <Badge variant="secondary" className="tabular-nums">
              {countByFamily.get(family) ?? 0}
            </Badge>
          </button>
        ))}
      </nav>

      <div className="mt-auto px-1 pt-4 text-[11px] leading-relaxed text-muted-foreground">
        Data is loaded entirely from your benchmark&apos;s <code className="text-foreground">results.json</code>. Nothing
        on this page is hardcoded.
      </div>
    </aside>
  );
}
