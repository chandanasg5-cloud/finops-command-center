import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { detectAnomalies } from "@/lib/finance/anomalies";
import { relatedTransactions } from "@/lib/finance/anomalyContext";
import { PageTitle } from "@/components/shell/PageTitle";
import { AnomalyQueue } from "@/components/anomalies/AnomalyQueue";

export const metadata: Metadata = { title: "Anomalies — Northwind AI" };

export default function Page() {
  const anomalies = detectAnomalies(dataset);
  const items = anomalies.map((anomaly) => ({
    anomaly,
    related: relatedTransactions(dataset, anomaly),
  }));
  return (
    <>
      <PageTitle title="Anomalies" sub="review queue · duplicates, spikes, outliers" />
      <AnomalyQueue items={items} />
    </>
  );
}
