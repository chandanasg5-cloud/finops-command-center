import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "./metrics";

test("aggregates all metrics for the real dataset", () => {
  const m = computeMetrics(generateDataset());
  expect(m.runway.months).toBeGreaterThan(4);
  expect(m.runway.months).toBeLessThan(11);
  expect(m.burn.netBurnCents).toBeGreaterThan(0);
  expect(m.concentration.vendors[0].vendor).toBe("Amazon Web Services");
  expect(m.forecast.projection).toHaveLength(6);
  expect(m.anomalies.length).toBeGreaterThanOrEqual(2);
});
