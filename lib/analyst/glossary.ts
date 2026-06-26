import type { Metrics } from "../finance/metrics";
import { formatUSD } from "../finance/money";

export interface Stat { label: string; value: string }
export interface Context { tip: string; stats: Stat[] }

export const RAISED_CENTS = 600000000; // $6.0M, matches the "vs $6.0M raised" card copy

const usd = (cents: number) => formatUSD(cents, { compact: true });
const signedPct = (n: number) => `${n >= 0 ? "+" : ""}${Math.round(n * 100)}%`;
const growthPct = (n: number) => `${(n * 100).toFixed(1)}%`;

export function cashContext(m: Metrics, raisedCents = RAISED_CENTS): Context {
  const remaining = Math.round((m.runway.cashCents / raisedCents) * 100);
  return {
    tip: "Cash currently on hand, against total capital raised.",
    stats: [
      { label: "Raised", value: usd(raisedCents) },
      { label: "Of raise left", value: `${remaining}%` },
    ],
  };
}

export function runwayContext(m: Metrics): Context {
  const r = m.runway;
  const burning = Number.isFinite(r.months);
  return {
    tip: burning
      ? "Months of cash left = cash ÷ average net burn."
      : "Not currently burning cash — runway is effectively unlimited.",
    stats: [
      { label: "Net burn / mo", value: usd(r.netBurnCents) },
      { label: "Zero-cash", value: r.zeroCashDate ?? "—" },
    ],
  };
}

export function netBurnContext(m: Metrics): Context {
  return {
    tip: "Net burn = gross spend − revenue, per month.",
    stats: [
      { label: "Gross burn", value: usd(m.burn.grossBurnCents) },
      { label: "MoM change", value: signedPct(m.burn.momChangePct) },
    ],
  };
}

export function mrrContext(m: Metrics): Context {
  return {
    tip: "Monthly recurring revenue, latest month.",
    stats: [
      { label: "Avg growth / mo", value: growthPct(m.forecast.avgGrowthPct) },
    ],
  };
}

export function runwayPanelContext(m: Metrics): Context {
  const r = m.runway;
  return {
    tip: "Projected cash balance carried forward until it reaches zero.",
    stats: [
      { label: "Cash", value: usd(r.cashCents) },
      { label: "Net burn / mo", value: usd(r.netBurnCents) },
      { label: "Zero-cash", value: r.zeroCashDate ?? "—" },
    ],
  };
}

export function forecastPanelContext(m: Metrics): Context {
  const f = m.forecast;
  return {
    tip: "MRR projected forward with a low/high confidence band.",
    stats: [
      { label: "Latest MRR", value: usd(f.lastMrrCents) },
      { label: "Avg growth / mo", value: growthPct(f.avgGrowthPct) },
      { label: "Horizon", value: `${f.projection.length} mo` },
    ],
  };
}

export function burnPanelContext(m: Metrics): Context {
  const b = m.burn;
  return {
    tip: "Monthly spend broken down by category (net vs gross).",
    stats: [
      { label: "Gross burn", value: usd(b.grossBurnCents) },
      { label: "Net burn", value: usd(b.netBurnCents) },
      { label: "MoM change", value: signedPct(b.momChangePct) },
    ],
  };
}

export function vendorPanelContext(m: Metrics): Context {
  const c = m.concentration;
  const top = c.vendors[0];
  return {
    tip: "Spend concentration across vendors (HHI over the window).",
    stats: [
      { label: "HHI", value: c.hhi.toFixed(2) },
      { label: "Concentration", value: c.label },
      { label: "Top vendor", value: top ? `${Math.round(top.share * 100)}%` : "—" },
    ],
  };
}

export function anomaliesPanelContext(m: Metrics): Context {
  const total = m.anomalies.length;
  const critical = m.anomalies.filter((a) => a.severity === "critical").length;
  return {
    tip: "Transactions flagged as duplicates, spikes, or outliers.",
    stats: [
      { label: "Flagged", value: String(total) },
      { label: "Critical", value: String(critical) },
    ],
  };
}
