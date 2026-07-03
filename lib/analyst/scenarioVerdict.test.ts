import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { BASELINE, computeScenarioOutcome } from "../scenario/apply";
import { scenarioVerdict } from "./scenarioVerdict";

const ds = generateDataset();
const base = computeScenarioOutcome(ds, BASELINE);

test("baseline params produce a baseline verdict", () => {
  const v = scenarioVerdict(base, base, BASELINE);
  expect(v.headline).toMatch(/Baseline/);
  expect(v.severity).toBe("info");
});

test("raising spend is critical and names the lever", () => {
  const p = { spendPct: 20, growthDeltaPct: 0, oneTimeCents: 0 };
  const v = scenarioVerdict(base, computeScenarioOutcome(ds, p), p);
  expect(v.severity).toBe("critical");
  expect(v.headline).toMatch(/shrinks/);
  expect(v.detail).toMatch(/raising spend 20%/);
});

test("cash-flow-positive scenario is called out", () => {
  const p = { spendPct: -30, growthDeltaPct: 0, oneTimeCents: 0 };
  const v = scenarioVerdict(base, computeScenarioOutcome(ds, p), p);
  expect(v.severity).toBe("info");
  expect(v.headline).toMatch(/default alive/);
});

test("multiple levers are all named", () => {
  const p = { spendPct: -10, growthDeltaPct: 1, oneTimeCents: 50_000_000 };
  const v = scenarioVerdict(base, computeScenarioOutcome(ds, p), p);
  expect(v.detail).toMatch(/cutting spend 10%/);
  expect(v.detail).toMatch(/1pp/);
  expect(v.detail).toMatch(/injection/);
});
