import type { Dataset } from "../data/types";
import type { ForecastPoint, ForecastResult } from "./types";

function nextMonth(month: string, step: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + step, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function computeForecast(ds: Dataset, horizon = 6, growthDeltaPct = 0): ForecastResult {
  const mrr = ds.months.map(m => m.mrrCents);
  const deltas: number[] = [];
  for (let i = Math.max(1, mrr.length - 3); i < mrr.length; i++) {
    deltas.push(mrr[i] / mrr[i - 1] - 1);
  }
  const avgGrowthPct =
    (deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0) + growthDeltaPct;

  const lastMonth = ds.months[ds.months.length - 1].month;
  const lastMrrCents = mrr[mrr.length - 1];

  const projection: ForecastPoint[] = [];
  let value = lastMrrCents;
  for (let step = 1; step <= horizon; step++) {
    value = value * (1 + avgGrowthPct);
    const mrrCents = Math.round(value);
    const band = 0.04 * step;
    projection.push({
      month: nextMonth(lastMonth, step),
      mrrCents,
      lowCents: Math.round(mrrCents * (1 - band)),
      highCents: Math.round(mrrCents * (1 + band)),
    });
  }
  return { lastMrrCents, avgGrowthPct, projection };
}
