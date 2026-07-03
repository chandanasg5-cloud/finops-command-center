"use client";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { Anomaly } from "@/lib/finance/types";
import { anomaliesPanelContext } from "@/lib/analyst/glossary";

const dot: Record<Anomaly["severity"], string> = {
  critical: "bg-accent-rose shadow-[0_0_10px_#fb7185]",
  warning: "bg-accent-amber shadow-[0_0_10px_#fbbf24]",
};

export default function AnomaliesPanel({ anomalies }: { anomalies: Anomaly[] }) {
  return (
    <Panel title="Payment Anomalies" accent="amber" href="/anomalies" linkLabel="review"
      {...anomaliesPanelContext({ anomalies } as never)}>
      <div className="space-y-3">
        {anomalies.length === 0 && <p className="text-sm text-slate-400">No anomalies detected.</p>}
        {anomalies.map((a, i) => (
          <div key={`${a.vendor}-${a.date}-${i}`} className="flex gap-3 rounded-lg bg-white/[0.02] p-3">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[a.severity]}`} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-100">{a.vendor}</span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">{a.kind}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">{a.reason}</p>
            </div>
            <span className="ml-auto shrink-0 text-sm text-slate-300 tnum">{formatUSD(a.amountCents, { compact: true })}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
