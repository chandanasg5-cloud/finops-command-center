import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { detectAnomalies } from "./anomalies";
import { generateDataset } from "../data/generate";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-05", cashCents: 0, mrrCents: 0 },
    { month: "2026-06", cashCents: 0, mrrCents: 0 },
  ],
  transactions: [
    { id: "1", date: "2026-05-01", vendor: "Salesforce", category: "saas", amountCents: 650_00 },
    { id: "2", date: "2026-05-24", vendor: "Salesforce", category: "saas", amountCents: 650_00 },
    { id: "3", date: "2026-05-02", vendor: "Notion", category: "saas", amountCents: 650_00 },
    { id: "4", date: "2026-06-02", vendor: "Notion", category: "saas", amountCents: 650_00 },
  ],
};

test("detects a duplicate as critical", () => {
  const a = detectAnomalies(ds);
  const dup = a.find(x => x.kind === "duplicate");
  expect(dup).toBeDefined();
  expect(dup!.vendor).toBe("Salesforce");
  expect(dup!.severity).toBe("critical");
});

test("the real dataset surfaces the AWS spike and the Salesforce duplicate", () => {
  const a = detectAnomalies(generateDataset());
  expect(a.some(x => x.kind === "duplicate" && x.vendor === "Salesforce")).toBe(true);
  expect(a.some(x => x.kind === "spike" && x.vendor === "Amazon Web Services")).toBe(true);
  expect(a[0].severity).toBe("critical"); // sorted critical-first
});
