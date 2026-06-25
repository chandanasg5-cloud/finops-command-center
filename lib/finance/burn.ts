import type { Dataset } from "../data/types";
import type { BurnResult, CategorySpend } from "./types";
import { monthExpensesCents } from "./runway";

export function computeBurn(ds: Dataset): BurnResult {
  const last = ds.months[ds.months.length - 1];
  const prev = ds.months[ds.months.length - 2];

  const grossBurnCents = monthExpensesCents(ds, last.month);
  const netBurnCents = grossBurnCents - last.mrrCents;

  const prevNet = prev ? monthExpensesCents(ds, prev.month) - prev.mrrCents : netBurnCents;
  const momChangePct = prevNet !== 0 ? (netBurnCents - prevNet) / prevNet : 0;

  const map = new Map<string, number>();
  for (const t of ds.transactions.filter(t => t.date.startsWith(last.month))) {
    map.set(t.category, (map.get(t.category) ?? 0) + t.amountCents);
  }
  const byCategory: CategorySpend[] = [...map.entries()]
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents);

  return { grossBurnCents, netBurnCents, momChangePct, byCategory };
}
