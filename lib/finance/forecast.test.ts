import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeForecast } from "./forecast";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-03", cashCents: 0, mrrCents: 100_00 },
    { month: "2026-04", cashCents: 0, mrrCents: 110_00 },
    { month: "2026-05", cashCents: 0, mrrCents: 121_00 },
    { month: "2026-06", cashCents: 0, mrrCents: 133_10 },
  ],
  transactions: [],
};

test("avg growth ~10% from last 3 deltas", () => {
  expect(computeForecast(ds).avgGrowthPct).toBeCloseTo(0.1, 4);
});

test("projects horizon months compounding from last MRR", () => {
  const f = computeForecast(ds, 6);
  expect(f.projection).toHaveLength(6);
  expect(f.projection[0].month).toBe("2026-07");
  expect(f.projection[0].mrrCents).toBeCloseTo(133_10 * 1.1, 0);
  expect(f.projection[5].month).toBe("2026-12");
});

test("confidence band widens with horizon", () => {
  const f = computeForecast(ds, 6);
  const w0 = f.projection[0].highCents - f.projection[0].lowCents;
  const w5 = f.projection[5].highCents - f.projection[5].lowCents;
  expect(w5).toBeGreaterThan(w0);
});
