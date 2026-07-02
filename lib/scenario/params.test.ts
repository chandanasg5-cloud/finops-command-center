import { expect, test } from "vitest";
import { BASELINE } from "./apply";
import { decodeScenario, encodeScenario } from "./params";

test("baseline encodes to empty string", () => {
  expect(encodeScenario(BASELINE)).toBe("");
});

test("encode/decode round-trips", () => {
  const p = { spendPct: -10, growthDeltaPct: 1.5, oneTimeCents: 25_000_000 };
  expect(decodeScenario(new URLSearchParams(encodeScenario(p)))).toEqual(p);
});

test("decode clamps and survives garbage", () => {
  const q = new URLSearchParams("spend=-999&growth=abc&cash=99999999999");
  const p = decodeScenario(q);
  expect(p.spendPct).toBe(-30);
  expect(p.growthDeltaPct).toBe(0);
  expect(p.oneTimeCents).toBe(100_000_000);
});

test("missing params decode to baseline", () => {
  expect(decodeScenario(new URLSearchParams(""))).toEqual(BASELINE);
});
