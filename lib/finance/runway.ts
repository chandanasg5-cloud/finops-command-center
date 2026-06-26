import type { Dataset } from "../data/types";
import type { RunwayResult } from "./types";

export function monthExpensesCents(ds: Dataset, month: string): number {
  return ds.transactions
    .filter(t => t.date.startsWith(month))
    .reduce((s, t) => s + t.amountCents, 0);
}

function addMonthsEndOfMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n + 1, 0)); // day 0 of next month = last day
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function computeRunway(ds: Dataset): RunwayResult {
  const recent = ds.months.slice(-3);
  const netBurns = recent.map(m => monthExpensesCents(ds, m.month) - m.mrrCents);
  const netBurnCents = Math.round(netBurns.reduce((a, b) => a + b, 0) / netBurns.length);
  const cashCents = ds.months[ds.months.length - 1].cashCents;

  if (netBurnCents <= 0) {
    return { cashCents, netBurnCents, months: Infinity, zeroCashDate: null };
  }
  const months = cashCents / netBurnCents;
  const zeroCashDate = addMonthsEndOfMonth(ds.months[ds.months.length - 1].month, Math.floor(months));
  return { cashCents, netBurnCents, months, zeroCashDate };
}
