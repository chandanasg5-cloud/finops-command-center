import { expect, test } from "vitest";
import { generateDataset } from "./generate";

const ds = generateDataset();

test("spans 18 months ending 2026-06", () => {
  expect(ds.months).toHaveLength(18);
  expect(ds.months[0].month).toBe("2025-01");
  expect(ds.months[17].month).toBe("2026-06");
  expect(ds.asOf).toBe("2026-06-30");
});

test("cash drains from ~$6M to ~$2.1M", () => {
  expect(ds.months[0].cashCents).toBeGreaterThan(580_000_00);
  const last = ds.months[17].cashCents;
  expect(last).toBeGreaterThan(180_000_00);
  expect(last).toBeLessThan(240_000_00);
});

test("MRR grows from ~$40k to ~$180k", () => {
  expect(ds.months[0].mrrCents).toBeLessThan(50_000_00);
  expect(ds.months[17].mrrCents).toBeGreaterThan(160_000_00);
  expect(ds.months[17].mrrCents).toBeLessThan(200_000_00);
});

test("AWS spikes ~3x in the final month vs three months earlier", () => {
  const aws = (m: string) =>
    ds.transactions.filter(t => t.vendor === "Amazon Web Services" && t.date.startsWith(m))
      .reduce((s, t) => s + t.amountCents, 0);
  expect(aws("2026-06")).toBeGreaterThan(aws("2026-03") * 2.5);
});

test("contains exactly one duplicate payment (same vendor+amount+month)", () => {
  const seen = new Map<string, number>();
  for (const t of ds.transactions) {
    const key = `${t.date.slice(0, 7)}|${t.vendor}|${t.amountCents}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dupes = [...seen.values()].filter(n => n > 1);
  expect(dupes).toHaveLength(1);
});

test("contains a one-off legal bill in the recent quarter", () => {
  const legal = ds.transactions.filter(t => t.category === "legal");
  expect(legal.length).toBe(1);
  expect(legal[0].amountCents).toBeGreaterThan(30_000_00);
});

test("is deterministic", () => {
  expect(generateDataset()).toEqual(generateDataset());
});
