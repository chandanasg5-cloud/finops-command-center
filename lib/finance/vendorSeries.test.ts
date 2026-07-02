import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { vendorMonthlySeries, vendorSummaries } from "./vendorSeries";

const ds = generateDataset();

test("series covers every month, zero-filled for absent vendors", () => {
  const aws = vendorMonthlySeries(ds, "Amazon Web Services");
  expect(aws).toHaveLength(ds.months.length);
  expect(aws[0].month).toBe("2025-01");
  for (const p of aws) expect(p.amountCents).toBeGreaterThan(0);

  const legal = vendorMonthlySeries(ds, "Wilson Sonsini LLP");
  expect(legal.filter((p) => p.amountCents > 0)).toHaveLength(1);
});

test("AWS spike is visible in its series", () => {
  const aws = vendorMonthlySeries(ds, "Amazon Web Services");
  const last = aws[aws.length - 1].amountCents;
  const mid = aws[9].amountCents;
  expect(last).toBeGreaterThan(mid * 2);
});

test("summaries are ranked by total spend with shares summing to ~1", () => {
  const s = vendorSummaries(ds);
  for (let i = 1; i < s.length; i++) {
    expect(s[i - 1].totalCents).toBeGreaterThanOrEqual(s[i].totalCents);
  }
  const top2 = [s[0].vendor, s[1].vendor];
  expect(top2).toContain("Gusto Payroll");
  expect(top2).toContain("Amazon Web Services");
  const shareSum = s.reduce((a, v) => a + v.share, 0);
  expect(shareSum).toBeCloseTo(1, 6);
  const aws = s.find((v) => v.vendor === "Amazon Web Services")!;
  expect(aws.txCount).toBe(ds.months.length);
  expect(aws.category).toBe("cloud");
});
