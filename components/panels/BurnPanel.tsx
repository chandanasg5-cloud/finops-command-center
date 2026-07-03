"use client";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { BurnResult } from "@/lib/finance/types";
import { burnPanelContext } from "@/lib/analyst/glossary";

const COLORS = ["#22d3ee", "#34d399", "#fbbf24", "#a78bfa", "#fb7185", "#60a5fa", "#f472b6"];

export default function BurnPanel({ burn }: { burn: BurnResult }) {
  const total = burn.byCategory.reduce((s, c) => s + c.amountCents, 0) || 1;
  return (
    <Panel title="Burn Rate" accent="amber" href="/transactions" linkLabel="transactions"
      {...burnPanelContext({ burn } as never)}>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="text-3xl font-semibold text-slate-50 tnum">{formatUSD(burn.netBurnCents, { compact: true })}</div>
          <div className="text-xs text-slate-400">net burn / mo · gross {formatUSD(burn.grossBurnCents, { compact: true })}</div>
        </div>
        <div className={`text-sm font-semibold ${burn.momChangePct >= 0 ? "text-accent-rose" : "text-accent-emerald"}`}>
          {burn.momChangePct >= 0 ? "▲" : "▼"} {Math.abs(Math.round(burn.momChangePct * 100))}% MoM
        </div>
      </div>
      <div className="space-y-2">
        {burn.byCategory.map((c, i) => (
          <div key={c.category}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="capitalize text-slate-300">{c.category}</span>
              <span className="text-slate-400 tnum">{formatUSD(c.amountCents, { compact: true })}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
              <div className="h-full rounded-full" style={{ width: `${(c.amountCents / total) * 100}%`, background: COLORS[i % COLORS.length] }} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
