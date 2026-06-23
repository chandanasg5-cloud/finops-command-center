import { expect, test } from "vitest";
import { mulberry32 } from "./rng";

test("mulberry32 is deterministic for a fixed seed", () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const seqA = [a(), a(), a()];
  const seqB = [b(), b(), b()];
  expect(seqA).toEqual(seqB);
  for (const v of seqA) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
});

test("different seeds diverge", () => {
  expect(mulberry32(1)()).not.toBe(mulberry32(2)());
});
