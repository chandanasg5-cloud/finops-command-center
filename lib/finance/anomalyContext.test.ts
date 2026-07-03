import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { detectAnomalies } from "./anomalies";
import { relatedTransactions } from "./anomalyContext";

const ds = generateDataset();
const anomalies = detectAnomalies(ds);

test("every anomaly has a stable, unique id", () => {
  for (const a of anomalies) {
    expect(a.id).toMatch(/^(duplicate|spike|outlier)\|/);
  }
  expect(new Set(anomalies.map((a) => a.id)).size).toBe(anomalies.length);
});

test("duplicate anomaly relates to exactly the two Salesforce charges", () => {
  const dup = anomalies.find((a) => a.kind === "duplicate");
  expect(dup).toBeDefined();
  const related = relatedTransactions(ds, dup!);
  expect(related).toHaveLength(2);
  for (const t of related) expect(t.vendor).toBe("Salesforce");
});

test("spike anomaly relates to that vendor's transactions in the spike month", () => {
  const spike = anomalies.find((a) => a.kind === "spike");
  expect(spike).toBeDefined();
  const related = relatedTransactions(ds, spike!);
  expect(related.length).toBeGreaterThanOrEqual(1);
  const month = spike!.date.slice(0, 7);
  for (const t of related) {
    expect(t.vendor).toBe(spike!.vendor);
    expect(t.date.slice(0, 7)).toBe(month);
  }
});

test("outlier lookup matches the exact transaction", () => {
  const legal = ds.transactions.find((t) => t.category === "legal")!;
  const related = relatedTransactions(ds, {
    id: `outlier|${legal.vendor}|${legal.date}|${legal.amountCents}`,
    kind: "outlier", severity: "warning", vendor: legal.vendor,
    date: legal.date, amountCents: legal.amountCents, reason: "",
  });
  expect(related).toHaveLength(1);
  expect(related[0].id).toBe(legal.id);
});
