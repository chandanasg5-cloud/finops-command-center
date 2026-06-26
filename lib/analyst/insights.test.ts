import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "../finance/metrics";
import { buildInsights } from "./insights";

const insights = buildInsights(computeMetrics(generateDataset()));

test("produces ranked insights, critical first", () => {
  expect(insights.length).toBeGreaterThanOrEqual(4);
  const sevRank = { critical: 0, warning: 1, info: 2 } as const;
  for (let i = 1; i < insights.length; i++) {
    expect(sevRank[insights[i].severity]).toBeGreaterThanOrEqual(sevRank[insights[i - 1].severity]);
  }
});

test("explains the runway story with numbers", () => {
  const runway = insights.find(i => i.module === "runway");
  expect(runway).toBeDefined();
  expect(runway!.detail).toMatch(/month/i);
});

test("flags the AWS vendor concentration", () => {
  const vendor = insights.find(i => i.module === "vendor");
  expect(vendor).toBeDefined();
  expect(vendor!.detail).toMatch(/Amazon Web Services/);
});
