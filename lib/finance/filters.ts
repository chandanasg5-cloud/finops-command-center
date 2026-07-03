import type { Category, Transaction } from "../data/types";

export interface TxFilter {
  query?: string;
  category?: Category | "all";
  month?: string | "all"; // YYYY-MM
  sortKey?: "date" | "amount";
  sortDir?: "asc" | "desc";
}

export function filterTransactions(txs: Transaction[], f: TxFilter = {}): Transaction[] {
  const q = (f.query ?? "").trim().toLowerCase();
  const out = txs.filter(
    (t) =>
      (!q || t.vendor.toLowerCase().includes(q)) &&
      (!f.category || f.category === "all" || t.category === f.category) &&
      (!f.month || f.month === "all" || t.date.startsWith(f.month)),
  );
  const dir = f.sortDir === "asc" ? 1 : -1;
  const key = f.sortKey ?? "date";
  out.sort((a, b) =>
    dir *
    (key === "date"
      ? a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
      : a.amountCents - b.amountCents || a.id.localeCompare(b.id)),
  );
  return out;
}

export function transactionMonths(txs: Transaction[]): string[] {
  return [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort();
}

export function totalCents(txs: Transaction[]): number {
  return txs.reduce((s, t) => s + t.amountCents, 0);
}
