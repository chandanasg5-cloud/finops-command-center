import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { filterTransactions, totalCents, transactionMonths } from "./filters";

const ds = generateDataset();

test("query matches vendor case-insensitively", () => {
  const rows = filterTransactions(ds.transactions, { query: "amazon" });
  expect(rows).toHaveLength(ds.months.length);
  for (const t of rows) expect(t.vendor).toBe("Amazon Web Services");
});

test("category and month filters compose", () => {
  const legal = filterTransactions(ds.transactions, { category: "legal" });
  expect(legal).toHaveLength(1);
  const sf = filterTransactions(ds.transactions, { query: "salesforce", month: "2026-05" });
  expect(sf).toHaveLength(2); // the duplicate charge
});

test("default sort is date desc; amount asc works", () => {
  const rows = filterTransactions(ds.transactions);
  expect(rows[0].date >= rows[rows.length - 1].date).toBeTruthy();
  const byAmount = filterTransactions(ds.transactions, { sortKey: "amount", sortDir: "asc" });
  for (let i = 1; i < byAmount.length; i++) {
    expect(byAmount[i].amountCents).toBeGreaterThanOrEqual(byAmount[i - 1].amountCents);
  }
});

test("no filter matches -> empty array, and helpers work", () => {
  expect(filterTransactions(ds.transactions, { query: "zzz-nonexistent" })).toHaveLength(0);
  const months = transactionMonths(ds.transactions);
  expect(months).toHaveLength(18);
  expect(months[0]).toBe("2025-01");
  expect(months[17]).toBe("2026-06");
  expect(totalCents([])).toBe(0);
  expect(totalCents(ds.transactions)).toBeGreaterThan(0);
});
