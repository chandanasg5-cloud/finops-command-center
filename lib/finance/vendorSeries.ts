import type { Category, Dataset } from "../data/types";

export interface VendorMonth { month: string; amountCents: number }

export interface VendorSummary {
  vendor: string;
  category: Category;
  totalCents: number;
  txCount: number;
  share: number; // of all-time total spend
}

export function vendorMonthlySeries(ds: Dataset, vendor: string): VendorMonth[] {
  const byMonth = new Map<string, number>(ds.months.map((m) => [m.month, 0]));
  for (const t of ds.transactions) {
    if (t.vendor !== vendor) continue;
    const m = t.date.slice(0, 7);
    byMonth.set(m, (byMonth.get(m) ?? 0) + t.amountCents);
  }
  return ds.months.map((m) => ({ month: m.month, amountCents: byMonth.get(m.month) ?? 0 }));
}

export function vendorSummaries(ds: Dataset): VendorSummary[] {
  const map = new Map<string, { category: Category; totalCents: number; txCount: number }>();
  for (const t of ds.transactions) {
    const cur = map.get(t.vendor) ?? { category: t.category, totalCents: 0, txCount: 0 };
    cur.totalCents += t.amountCents;
    cur.txCount += 1;
    map.set(t.vendor, cur);
  }
  const grand = [...map.values()].reduce((s, v) => s + v.totalCents, 0) || 1;
  return [...map.entries()]
    .map(([vendor, v]) => ({ vendor, ...v, share: v.totalCents / grand }))
    .sort((a, b) => b.totalCents - a.totalCents);
}
