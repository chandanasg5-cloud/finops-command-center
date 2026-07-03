import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeForecast } from "../finance/forecast";
import { applyScenario, BASELINE, computeScenarioOutcome, isBaseline } from "./apply";

const ds = generateDataset();
const base = computeScenarioOutcome(ds, BASELINE);

test("baseline is the identity", () => {
  expect(isBaseline(BASELINE)).toBeTruthy();
  expect(applyScenario(ds, BASELINE)).toBe(ds);
  expect(base.runway.months).toBeCloseTo(
    computeScenarioOutcome(ds, { spendPct: 0, growthDeltaPct: 0, oneTimeCents: 0 }).runway.months, 6);
});

test("cutting spend lowers net burn and extends runway", () => {
  const cut = computeScenarioOutcome(ds, { spendPct: -10, growthDeltaPct: 0, oneTimeCents: 0 });
  expect(cut.runway.netBurnCents).toBeLessThan(base.runway.netBurnCents);
  expect(cut.runway.months).toBeGreaterThan(base.runway.months);
});

test("raising spend shrinks runway", () => {
  const up = computeScenarioOutcome(ds, { spendPct: 20, growthDeltaPct: 0, oneTimeCents: 0 });
  expect(up.runway.months).toBeLessThan(base.runway.months);
});

test("a deep cut makes the company cash-flow positive", () => {
  const deep = computeScenarioOutcome(ds, { spendPct: -30, growthDeltaPct: 0, oneTimeCents: 0 });
  expect(deep.runway.netBurnCents).toBeLessThanOrEqual(0);
  expect(Number.isFinite(deep.runway.months)).toBe(false);
  expect(deep.runway.zeroCashDate).toBeNull();
});

test("a cash injection extends runway without touching burn", () => {
  const raise = computeScenarioOutcome(ds, { spendPct: 0, growthDeltaPct: 0, oneTimeCents: 25_000_000 });
  expect(raise.runway.netBurnCents).toBe(base.runway.netBurnCents);
  expect(raise.runway.cashCents).toBe(base.runway.cashCents + 25_000_000);
  expect(raise.runway.months).toBeGreaterThan(base.runway.months);
});

test("growth delta shifts the forecast", () => {
  const plain = computeForecast(ds);
  const boosted = computeForecast(ds, 6, 0.02);
  expect(boosted.avgGrowthPct).toBeCloseTo(plain.avgGrowthPct + 0.02, 6);
  expect(boosted.projection[5].mrrCents).toBeGreaterThan(plain.projection[5].mrrCents);
  const outcome = computeScenarioOutcome(ds, { spendPct: 0, growthDeltaPct: 2, oneTimeCents: 0 });
  expect(outcome.forecast.avgGrowthPct).toBeCloseTo(plain.avgGrowthPct + 0.02, 6);
});

test("scenario does not mutate the input dataset", () => {
  const before = JSON.stringify(ds.months[ds.months.length - 1]);
  computeScenarioOutcome(ds, { spendPct: -10, growthDeltaPct: 1, oneTimeCents: 10_000_000 });
  expect(JSON.stringify(ds.months[ds.months.length - 1])).toBe(before);
});
