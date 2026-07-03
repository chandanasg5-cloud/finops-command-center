import type { ScenarioParams } from "./apply";

export const LIMITS = {
  spendPct: 30,              // ±%
  growthDeltaPct: 5,         // ±pp
  oneTimeCents: 100_000_000, // ±$1M
} as const;

const clamp = (n: number, abs: number) => Math.min(abs, Math.max(-abs, n));

/** Decode from URL query. Invalid or missing values degrade to baseline (0). */
export function decodeScenario(q: { get(k: string): string | null }): ScenarioParams {
  const num = (k: string) => {
    const v = Number(q.get(k));
    return Number.isFinite(v) ? v : 0;
  };
  return {
    spendPct: clamp(Math.round(num("spend")), LIMITS.spendPct),
    growthDeltaPct: clamp(num("growth"), LIMITS.growthDeltaPct),
    oneTimeCents: clamp(Math.round(num("cash")) * 100, LIMITS.oneTimeCents), // URL carries dollars
  };
}

/** Encode to a query string (no leading "?"); only non-default keys. */
export function encodeScenario(p: ScenarioParams): string {
  const q = new URLSearchParams();
  if (p.spendPct !== 0) q.set("spend", String(p.spendPct));
  if (p.growthDeltaPct !== 0) q.set("growth", String(p.growthDeltaPct));
  if (p.oneTimeCents !== 0) q.set("cash", String(Math.round(p.oneTimeCents / 100)));
  return q.toString();
}
