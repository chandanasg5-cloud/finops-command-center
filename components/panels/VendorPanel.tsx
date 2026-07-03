"use client";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { ConcentrationResult } from "@/lib/finance/types";
import { vendorPanelContext } from "@/lib/analyst/glossary";

export default function VendorPanel({ concentration }: { concentration: ConcentrationResult }) {
  const labelColor = concentration.label === "Concentrated" ? "text-accent-rose"
    : concentration.label === "Moderate" ? "text-accent-amber" : "text-accent-emerald";
  return (
    <Panel title="Vendor Concentration Risk" accent="rose" href="/vendors" linkLabel="vendors"
      {...vendorPanelContext({ concentration } as never)}>
      <div className="mb-4 flex items-baseline gap-3">
        <span className={`text-2xl font-semibold ${labelColor}`}>{concentration.label}</span>
        <span className="text-xs text-slate-400 tnum">HHI {concentration.hhi.toFixed(2)}</span>
      </div>
      <div className="space-y-2.5">
        {concentration.vendors.slice(0, 6).map((v) => (
          <div key={v.vendor} className="flex items-center gap-3">
            <span className="w-40 truncate text-xs text-slate-300">{v.vendor}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
              <div className={`h-full rounded-full ${v.flagged ? "bg-accent-rose" : "bg-accent-cyan"}`} style={{ width: `${Math.max(4, v.share * 100)}%` }} />
            </div>
            <span className={`w-12 text-right text-xs tnum ${v.flagged ? "text-accent-rose" : "text-slate-400"}`}>{Math.round(v.share * 100)}%</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
