// Canonical display order for quantization levels, independent of JSON insertion order,
// so a series keeps the same color/position across charts regardless of run order.
export const QUANT_ORDER = ["FP32", "FP16", "BF16", "8-bit", "4-bit"];

export function sortByCanonicalOrder(keys: string[], order: string[]): string[] {
  return [...keys].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}
