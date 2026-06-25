import type { Metrics } from "../finance/metrics";
import { formatUSD } from "../finance/money";
import type { Insight } from "./types";

export function buildInsights(m: Metrics): Insight[] {
  const out: Insight[] = [];

  // Runway
  const months = m.runway.months;
  const runwaySev = months < 9 ? "critical" : months < 15 ? "warning" : "info";
  out.push({
    id: "runway", severity: runwaySev, module: "runway",
    headline: `${months.toFixed(1)} months of runway remaining`,
    detail: `About ${months.toFixed(1)} months left: at the current net burn of ${formatUSD(m.runway.netBurnCents)}/month against ${formatUSD(m.runway.cashCents)} cash, the balance reaches zero around ${m.runway.zeroCashDate}.`,
  });

  // Burn
  const pct = Math.round(m.burn.momChangePct * 100);
  const topCat = m.burn.byCategory[0];
  if (Math.abs(pct) >= 5) {
    out.push({
      id: "burn", severity: pct >= 25 ? "critical" : "warning", module: "burn",
      headline: `Net burn ${pct >= 0 ? "rose" : "fell"} ${Math.abs(pct)}% month-over-month`,
      detail: `Gross burn is ${formatUSD(m.burn.grossBurnCents)}, led by ${topCat.category} at ${formatUSD(topCat.amountCents)}. ${pct >= 0 ? "Rising burn is what compressed runway." : "Lower burn is extending runway."}`,
    });
  }

  // Vendor concentration
  const top = m.concentration.vendors[0];
  if (top?.flagged) {
    out.push({
      id: "vendor", severity: "warning", module: "vendor",
      headline: `${top.vendor} is ${Math.round(top.share * 100)}% of vendor spend`,
      detail: `Spend is ${m.concentration.label.toLowerCase()} (HHI ${m.concentration.hhi.toFixed(2)}). ${top.vendor} is a single point of failure — a price change or outage hits hard.`,
    });
  }

  // Revenue
  const g = Math.round(m.forecast.avgGrowthPct * 1000) / 10;
  out.push({
    id: "revenue", severity: g < 4 ? "warning" : "info", module: "revenue",
    headline: `MRR growing ${g}% per month`,
    detail: `From ${formatUSD(m.forecast.lastMrrCents)} today, the trend projects ${formatUSD(m.forecast.projection[m.forecast.projection.length - 1].mrrCents)} in 6 months. ${g < 4 ? "Growth has stalled — revenue won't outrun burn at this pace." : "Growth is healthy."}`,
  });

  // Anomalies (one insight per critical anomaly)
  for (const a of m.anomalies.filter(a => a.severity === "critical")) {
    out.push({
      id: `anomaly-${a.vendor}-${a.date}`, severity: "critical", module: "anomaly",
      headline: `Payment anomaly: ${a.vendor}`,
      detail: a.reason,
    });
  }

  const rank = { critical: 0, warning: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
