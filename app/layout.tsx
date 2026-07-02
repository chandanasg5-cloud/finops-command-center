import "./globals.css";
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { detectAnomalies } from "@/lib/finance/anomalies";
import { Shell } from "@/components/shell/Shell";

export const metadata: Metadata = {
  title: "Northwind AI — Command Center",
  description: "FinOps command center",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const anomalyIds = detectAnomalies(dataset).map((a) => a.id);
  return (
    <html lang="en">
      <body className="font-mono antialiased">
        <Shell asOf={dataset.asOf} anomalyIds={anomalyIds}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
