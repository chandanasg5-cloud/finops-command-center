import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Northwind AI — Command Center",
  description: "FinOps command center",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-mono antialiased">{children}</body>
    </html>
  );
}
