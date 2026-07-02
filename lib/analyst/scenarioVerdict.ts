import type { ScenarioOutcome, ScenarioParams } from "../scenario/apply";
import { isBaseline } from "../scenario/apply";
import { formatUSD } from "../finance/money";

export interface Verdict {
  severity: "critical" | "warning" | "info";
  headline: string;
  detail: string;
}

const fmtMo = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)} months` : "indefinite");

function describeLevers(p: ScenarioParams): string {
  const parts: string[] = [];
  if (p.spendPct !== 0)
    parts.push(`${p.spendPct > 0 ? "raising" : "cutting"} spend ${Math.abs(p.spendPct)}%`);
  if (p.growthDeltaPct !== 0)
    parts.push(`${p.growthDeltaPct > 0 ? "adding" : "losing"} ${Math.abs(p.growthDeltaPct)}pp monthly growth`);
  if (p.oneTimeCents !== 0)
    parts.push(`a one-time ${p.oneTimeCents > 0 ? "injection" : "cost"} of ${formatUSD(Math.abs(p.oneTimeCents), { compact: true })}`);
  return parts.join(", ");
}

export function scenarioVerdict(
  baseline: ScenarioOutcome,
  scenario: ScenarioOutcome,
  p: ScenarioParams,
): Verdict {
  if (isBaseline(p)) {
    return {
      severity: "info",
      headline: `Baseline: ${fmtMo(baseline.runway.months)} of runway`,
      detail: `At the current net burn of ${formatUSD(baseline.runway.netBurnCents)}/month, cash runs out around ${baseline.runway.zeroCashDate ?? "—"}. Move the levers to explore a scenario.`,
    };
  }

  const levers = describeLevers(p);

  if (!Number.isFinite(scenario.runway.months)) {
    return {
      severity: "info",
      headline: "This plan is default alive",
      detail: `With ${levers}, monthly revenue covers spend (net ${formatUSD(-scenario.runway.netBurnCents)}/month positive) — runway is no longer the constraint.`,
    };
  }

  const delta = scenario.runway.months - baseline.runway.months;
  const severity =
    scenario.runway.months < 9 ? "critical" : scenario.runway.months < 15 ? "warning" : "info";
  const last = scenario.forecast.projection[scenario.forecast.projection.length - 1];
  return {
    severity,
    headline: `Runway ${delta >= 0 ? "extends" : "shrinks"} to ${fmtMo(scenario.runway.months)} (${delta >= 0 ? "+" : ""}${delta.toFixed(1)})`,
    detail: `With ${levers}, zero-cash moves from ${baseline.runway.zeroCashDate ?? "—"} to ${scenario.runway.zeroCashDate ?? "—"} and MRR projects to ${formatUSD(last.mrrCents, { compact: true })} in 6 months.`,
  };
}
