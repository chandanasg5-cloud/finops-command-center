import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "../finance/metrics";
import type { Metrics } from "../finance/metrics";
import {
  RAISED_CENTS, cashContext, runwayContext, netBurnContext, mrrContext,
  runwayPanelContext, forecastPanelContext, burnPanelContext,
  vendorPanelContext, anomaliesPanelContext,
} from "./glossary";

const m = computeMetrics(generateDataset());

const everyContext = [
  cashContext(m), runwayContext(m), netBurnContext(m), mrrContext(m),
  runwayPanelContext(m), forecastPanelContext(m), burnPanelContext(m),
  vendorPanelContext(m), anomaliesPanelContext(m),
];

test("every context has a non-empty tip and at least one stat", () => {
  for (const c of everyContext) {
    expect(c.tip.length).toBeGreaterThan(0);
    expect(c.stats.length).toBeGreaterThanOrEqual(1);
    for (const s of c.stats) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.value.length).toBeGreaterThan(0);
    }
  }
});

test("cash context computes percent of raise remaining", () => {
  const synthetic = { runway: { cashCents: 300000000 } } as Metrics;
  const c = cashContext(synthetic, RAISED_CENTS);
  expect(c.tip).toMatch(/raised/i);
  expect(c.stats.find(s => s.label === "Of raise left")!.value).toBe("50%");
  expect(c.stats.find(s => s.label === "Raised")!.value).toBe("$6.0M");
});

test("runway context handles a non-burning (Infinity) runway", () => {
  const synthetic = {
    runway: { months: Infinity, netBurnCents: 0, zeroCashDate: null, cashCents: 100 },
  } as Metrics;
  const c = runwayContext(synthetic);
  expect(c.tip).toMatch(/not currently burning/i);
  expect(c.stats.find(s => s.label === "Zero-cash")!.value).toBe("—");
});

test("anomalies context counts total and critical", () => {
  const synthetic = {
    anomalies: [
      { severity: "critical" }, { severity: "warning" }, { severity: "critical" },
    ],
  } as Metrics;
  const c = anomaliesPanelContext(synthetic);
  expect(c.stats.find(s => s.label === "Flagged")!.value).toBe("3");
  expect(c.stats.find(s => s.label === "Critical")!.value).toBe("2");
});

test("vendor context surfaces HHI label and top-vendor share", () => {
  const c = vendorPanelContext(m);
  expect(c.stats.some(s => s.label === "Concentration")).toBe(true);
  expect(c.stats.find(s => s.label === "Top vendor")!.value).toMatch(/%$/);
});
