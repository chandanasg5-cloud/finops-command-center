import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeConcentration } from "./concentration";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-04", cashCents: 0, mrrCents: 0 },
    { month: "2026-05", cashCents: 0, mrrCents: 0 },
    { month: "2026-06", cashCents: 0, mrrCents: 0 },
  ],
  transactions: [
    { id: "1", date: "2026-06-01", vendor: "Big", category: "payroll", amountCents: 600_00 },
    { id: "2", date: "2026-06-01", vendor: "Small1", category: "saas", amountCents: 200_00 },
    { id: "3", date: "2026-06-01", vendor: "Small2", category: "saas", amountCents: 200_00 },
  ],
};

test("computes vendor shares and flags concentration over threshold", () => {
  const c = computeConcentration(ds);
  expect(c.vendors[0].vendor).toBe("Big");
  expect(c.vendors[0].share).toBeCloseTo(0.6, 5);
  expect(c.vendors[0].flagged).toBe(true);
  expect(c.vendors[1].flagged).toBe(false);
});

test("HHI and label", () => {
  // 0.6^2 + 0.2^2 + 0.2^2 = 0.44 -> Concentrated
  const c = computeConcentration(ds);
  expect(c.hhi).toBeCloseTo(0.44, 5);
  expect(c.label).toBe("Concentrated");
});
