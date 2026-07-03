import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { PageTitle } from "@/components/shell/PageTitle";
import { TransactionsTable } from "@/components/transactions/TransactionsTable";

export const metadata: Metadata = { title: "Transactions — Northwind AI" };

export default function Page() {
  return (
    <>
      <PageTitle title="Transactions" sub={`every payment · ${dataset.transactions.length} records`} />
      <TransactionsTable transactions={dataset.transactions} />
    </>
  );
}
