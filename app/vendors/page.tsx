import { Suspense } from "react";
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { PageTitle } from "@/components/shell/PageTitle";
import { VendorExplorer } from "@/components/vendors/VendorExplorer";

export const metadata: Metadata = { title: "Vendors — Northwind AI" };

export default function Page() {
  return (
    <>
      <PageTitle title="Vendors" sub="who gets the money · concentration risk" />
      <Suspense fallback={null}>
        <VendorExplorer dataset={dataset} />
      </Suspense>
    </>
  );
}
