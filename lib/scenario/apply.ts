import type { Dataset } from "../data/types";
import type { ForecastResult, RunwayResult } from "../finance/types";
import { computeRunway } from "../finance/runway";
import { computeForecast } from "../finance/forecast";

/**
 * Forward-looking what-if levers.
 * spendPct: whole percent applied to go-forward spend (the trailing 3-month
 *   window the runway math reads). growthDeltaPct: percentage points added to
 *   monthly MRR growth. oneTimeCents: cash event at the latest month
 *   (positive = injection, negative = cost).
 */
export interface ScenarioParams {
  spendPct: number;
  growthDeltaPct: number;
  oneTimeCents: number;
}

export const BASELINE: ScenarioParams = { spendPct: 0, growthDeltaPct: 0, oneTimeCents: 0 };

export function isBaseline(p: ScenarioParams): boolean {
  return p.spendPct === 0 && p.growthDeltaPct === 0 && p.oneTimeCents === 0;
}

export function applyScenario(ds: Dataset, p: ScenarioParams): Dataset {
  if (isBaseline(p)) return ds;
  const window = new Set(ds.months.slice(-3).map((m) => m.month));
  const factor = 1 + p.spendPct / 100;
  const transactions =
    p.spendPct === 0
      ? ds.transactions
      : ds.transactions.map((t) =>
          window.has(t.date.slice(0, 7))
            ? { ...t, amountCents: Math.round(t.amountCents * factor) }
            : t,
        );
  const months =
    p.oneTimeCents === 0
      ? ds.months
      : ds.months.map((m, i) =>
          i === ds.months.length - 1 ? { ...m, cashCents: m.cashCents + p.oneTimeCents } : m,
        );
  return { ...ds, months, transactions };
}

export interface ScenarioOutcome {
  runway: RunwayResult;
  forecast: ForecastResult;
}

export function computeScenarioOutcome(ds: Dataset, p: ScenarioParams): ScenarioOutcome {
  const s = applyScenario(ds, p);
  return { runway: computeRunway(s), forecast: computeForecast(s, 6, p.growthDeltaPct / 100) };
}
