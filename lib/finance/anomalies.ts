import type { Dataset, Transaction } from "../data/types";
import type { Anomaly } from "./types";
import { formatUSD } from "./money";

const month = (t: Transaction) => t.date.slice(0, 7);

const anomalyId = (kind: string, vendor: string, date: string, amountCents: number) =>
  `${kind}|${vendor}|${date}|${amountCents}`;

export function detectAnomalies(ds: Dataset): Anomaly[] {
  const claimed = new Set<string>();          // transaction ids already explained
  const anomalies: Anomaly[] = [];
  const latestMonth = ds.months[ds.months.length - 1].month;

  // 1. Duplicates: same vendor + amount + month, more than once.
  const groups = new Map<string, Transaction[]>();
  for (const t of ds.transactions) {
    const key = `${month(t)}|${t.vendor}|${t.amountCents}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(t);
  }
  for (const list of groups.values()) {
    if (list.length > 1) {
      const t = list[list.length - 1];
      claimed.add(t.id);
      anomalies.push({
        id: anomalyId("duplicate", t.vendor, t.date, t.amountCents),
        kind: "duplicate", severity: "critical", vendor: t.vendor, date: t.date,
        amountCents: t.amountCents,
        reason: `Charged ${list.length}× for ${formatUSD(t.amountCents)} in ${month(t)} — likely a duplicate payment.`,
      });
    }
  }

  // 2. Spikes: a vendor's latest-month total >= 2.5x its trailing monthly average.
  const byVendorMonth = new Map<string, Map<string, number>>();
  for (const t of ds.transactions) {
    const m = byVendorMonth.get(t.vendor) ?? byVendorMonth.set(t.vendor, new Map()).get(t.vendor)!;
    m.set(month(t), (m.get(month(t)) ?? 0) + t.amountCents);
  }
  for (const [vendor, months] of byVendorMonth) {
    const latest = months.get(latestMonth);
    if (latest === undefined) continue;
    const priors = [...months.entries()].filter(([m]) => m !== latestMonth).map(([, v]) => v);
    if (priors.length < 2) continue;
    const avg = priors.reduce((a, b) => a + b, 0) / priors.length;
    if (avg > 0 && latest >= avg * 2.5) {
      anomalies.push({
        id: anomalyId("spike", vendor, `${latestMonth}-28`, latest),
        kind: "spike", severity: "warning", vendor, date: `${latestMonth}-28`,
        amountCents: latest,
        reason: `${vendor} spend hit ${formatUSD(latest)} in ${latestMonth} — ${(latest / avg).toFixed(1)}× its trailing average.`,
      });
    }
  }

  // 3. Outliers: a single transaction > mean + 3*stdev within its category.
  const byCat = new Map<string, Transaction[]>();
  for (const t of ds.transactions) {
    (byCat.get(t.category) ?? byCat.set(t.category, []).get(t.category)!).push(t);
  }
  for (const list of byCat.values()) {
    if (list.length < 4) continue;
    const amts = list.map(t => t.amountCents);
    const mean = amts.reduce((a, b) => a + b, 0) / amts.length;
    const variance = amts.reduce((a, b) => a + (b - mean) ** 2, 0) / amts.length;
    const std = Math.sqrt(variance);
    for (const t of list) {
      if (!claimed.has(t.id) && t.amountCents > mean + 3 * std) {
        claimed.add(t.id);
        anomalies.push({
          id: anomalyId("outlier", t.vendor, t.date, t.amountCents),
          kind: "outlier", severity: "warning", vendor: t.vendor, date: t.date,
          amountCents: t.amountCents,
          reason: `${formatUSD(t.amountCents)} to ${t.vendor} is far above typical ${t.category} spend.`,
        });
      }
    }
  }

  const rank = (s: Anomaly["severity"]) => (s === "critical" ? 0 : 1);
  return anomalies.sort((a, b) => rank(a.severity) - rank(b.severity) || b.date.localeCompare(a.date));
}
