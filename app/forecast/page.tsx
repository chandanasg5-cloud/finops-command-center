import { Suspense } from "react";
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { PageTitle } from "@/components/shell/PageTitle";
import { ScenarioLab } from "@/components/forecast/ScenarioLab";

export const metadata: Metadata = { title: "Forecast & Scenarios — Northwind AI" };

export default function Page() {
  return (
    <>
      <PageTitle title="Forecast & Scenarios" sub="what happens if · shareable via URL" />
      <Suspense fallback={null}>
        <ScenarioLab dataset={dataset} />
      </Suspense>
    </>
  );
}
