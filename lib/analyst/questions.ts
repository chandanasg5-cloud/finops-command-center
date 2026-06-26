import type { Metrics } from "../finance/metrics";
import { formatUSD } from "../finance/money";

export interface QA { question: string; answer: string }

export function presetQuestions(m: Metrics): QA[] {
  const pct = Math.round(m.burn.momChangePct * 100);
  const top = m.concentration.vendors[0];
  const g = Math.round(m.forecast.avgGrowthPct * 1000) / 10;
  const lastProj = m.forecast.projection[m.forecast.projection.length - 1];

  return [
    {
      question: "Why did runway drop?",
      answer: `Runway is ${m.runway.months.toFixed(1)} months because net burn ${pct >= 0 ? "rose" : "fell"} ${Math.abs(pct)}% to ${formatUSD(m.runway.netBurnCents)}/mo. The biggest driver is ${m.burn.byCategory[0].category} (${formatUSD(m.burn.byCategory[0].amountCents)}), with the AWS spike adding fuel.`,
    },
    {
      question: "What's our biggest risk?",
      answer: `Two stand out: a ${m.concentration.label.toLowerCase()} vendor base where ${top.vendor} is ${Math.round(top.share * 100)}% of spend, and ${m.anomalies.length} flagged payment anomalies including a duplicate charge. Either could quietly drain cash.`,
    },
    {
      question: "Are we going to hit our revenue targets?",
      answer: `MRR is growing ${g}% per month and projects to ${formatUSD(lastProj.mrrCents)} in 6 months (range ${formatUSD(lastProj.lowCents)}–${formatUSD(lastProj.highCents)}). ${g < 4 ? "That pace won't outrun burn — growth needs to re-accelerate." : "On this trajectory revenue meaningfully offsets burn."}`,
    },
  ];
}
