// Fixed-order categorical slots from the validated reference palette (see globals.css).
// Never cycle or reassign - series N always gets slot N, across every chart.
export const CATEGORICAL = [
  "var(--chart-1)", // blue
  "var(--chart-2)", // aqua
  "var(--chart-3)", // yellow
  "var(--chart-4)", // green
  "var(--chart-5)", // violet
] as const;

export const CHART_GRIDLINE = "var(--chart-gridline)";
export const CHART_AXIS = "var(--chart-axis)";
export const CHART_MUTED = "var(--chart-muted)";

export function colorForIndex(i: number): string {
  return CATEGORICAL[i % CATEGORICAL.length];
}

/** Stable series->color assignment: same key always maps to the same slot, in first-seen order. */
export function buildColorScale(keys: string[]): Map<string, string> {
  const scale = new Map<string, string>();
  keys.forEach((key, i) => scale.set(key, colorForIndex(i)));
  return scale;
}
