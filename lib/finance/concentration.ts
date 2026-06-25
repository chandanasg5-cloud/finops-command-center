import type { Dataset } from "../data/types";
import type { ConcentrationResult, VendorShare } from "./types";

export function computeConcentration(
  ds: Dataset,
  windowMonths = 3,
  flagThreshold = 0.25,
): ConcentrationResult {
  const window = ds.months.slice(-windowMonths).map(m => m.month);
  const inWindow = ds.transactions.filter(t => window.includes(t.date.slice(0, 7)));

  const map = new Map<string, number>();
  for (const t of inWindow) map.set(t.vendor, (map.get(t.vendor) ?? 0) + t.amountCents);
  const total = [...map.values()].reduce((a, b) => a + b, 0) || 1;

  const vendors: VendorShare[] = [...map.entries()]
    .map(([vendor, amountCents]) => {
      const share = amountCents / total;
      return { vendor, amountCents, share, flagged: share > flagThreshold };
    })
    .sort((a, b) => b.amountCents - a.amountCents);

  const hhi = vendors.reduce((s, v) => s + v.share * v.share, 0);
  const label = hhi < 0.15 ? "Diversified" : hhi < 0.25 ? "Moderate" : "Concentrated";

  return { vendors, hhi, label, windowMonths };
}
