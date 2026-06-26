import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeBurn } from "./burn";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-05", cashCents: 500_000_00, mrrCents: 100_000_00 },
    { month: "2026-06", cashCents: 300_000_00, mrrCents: 120_000_00 },
  ],
  transactions: [
    { id: "1", date: "2026-05-01", vendor: "P", category: "payroll", amountCents: 200_000_00 },
    { id: "2", date: "2026-06-01", vendor: "P", category: "payroll", amountCents: 250_000_00 },
    { id: "3", date: "2026-06-03", vendor: "A", category: "cloud", amountCents: 50_000_00 },
  ],
};

test("computes gross and net burn for latest month", () => {
  const b = computeBurn(ds);
  expect(b.grossBurnCents).toBe(300_000_00);          // 250k + 50k
  expect(b.netBurnCents).toBe(180_000_00);            // 300k - 120k
});

test("MoM net burn change percent", () => {
  // prior net burn = 200k - 100k = 100k; current = 180k; change = +0.8
  expect(computeBurn(ds).momChangePct).toBeCloseTo(0.8, 5);
});

test("category breakdown is sorted desc", () => {
  const cats = computeBurn(ds).byCategory;
  expect(cats[0]).toEqual({ category: "payroll", amountCents: 250_000_00 });
  expect(cats[1]).toEqual({ category: "cloud", amountCents: 50_000_00 });
});
