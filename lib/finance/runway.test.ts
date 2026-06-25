import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeRunway, monthExpensesCents } from "./runway";

function makeDs(): Dataset {
  return {
    asOf: "2026-06-30",
    months: [
      { month: "2026-04", cashCents: 1_000_000_00, mrrCents: 100_00 },
      { month: "2026-05", cashCents: 800_000_00, mrrCents: 100_00 },
      { month: "2026-06", cashCents: 600_000_00, mrrCents: 100_00 },
    ],
    transactions: [
      { id: "a", date: "2026-04-01", vendor: "X", category: "office", amountCents: 200_100_00 },
      { id: "b", date: "2026-05-01", vendor: "X", category: "office", amountCents: 200_100_00 },
      { id: "c", date: "2026-06-01", vendor: "X", category: "office", amountCents: 200_100_00 },
    ],
  };
}

test("sums a month's expenses", () => {
  expect(monthExpensesCents(makeDs(), "2026-06")).toBe(200_100_00);
});

test("runway = cash / avg net burn over last 3 months", () => {
  const r = computeRunway(makeDs());
  // net burn each month = 200_100_00 - 100_00 = 200_000_00; cash 600_000_00 -> 3 months
  expect(r.netBurnCents).toBe(200_000_00);
  expect(r.months).toBeCloseTo(3, 5);
  expect(r.zeroCashDate).toBe("2026-09-30");
});

test("profitable company has infinite runway", () => {
  const ds = makeDs();
  ds.transactions = ds.transactions.map(t => ({ ...t, amountCents: 0 }));
  const r = computeRunway(ds);
  expect(r.months).toBe(Infinity);
  expect(r.zeroCashDate).toBeNull();
});
