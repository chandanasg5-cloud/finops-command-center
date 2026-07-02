import type { Dataset, Transaction } from "../data/types";
import type { Anomaly } from "./types";

/** Transactions that explain an anomaly, sorted by date. */
export function relatedTransactions(ds: Dataset, a: Anomaly): Transaction[] {
  const m = a.date.slice(0, 7);
  return ds.transactions
    .filter((t) => {
      if (t.vendor !== a.vendor) return false;
      if (a.kind === "duplicate") return t.date.slice(0, 7) === m && t.amountCents === a.amountCents;
      if (a.kind === "spike") return t.date.slice(0, 7) === m;
      return t.date === a.date && t.amountCents === a.amountCents;
    })
    .sort((x, y) => x.date.localeCompare(y.date));
}
