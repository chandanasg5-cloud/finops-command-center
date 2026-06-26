import { expect, test } from "vitest";
import { formatUSD, dollars } from "./money";

test("formats cents as USD", () => {
  expect(formatUSD(1234567)).toBe("$12,345.67");
  expect(formatUSD(0)).toBe("$0.00");
});

test("compact formatting", () => {
  expect(formatUSD(120_000_00, { compact: true })).toBe("$120.0K");
  expect(formatUSD(2_100_000_00, { compact: true })).toBe("$2.1M");
});

test("dollars converts cents", () => {
  expect(dollars(250)).toBe(2.5);
});
