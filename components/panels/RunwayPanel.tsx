"use client";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { MonthPoint } from "@/lib/data/types";
import type { RunwayResult } from "@/lib/finance/types";
import { runwayPanelContext } from "@/lib/analyst/glossary";

export default function RunwayPanel({ months, runway }: { months: MonthPoint[]; runway: RunwayResult }) {
  const data = months.map((m) => ({ month: m.month.slice(2), cash: m.cashCents / 100 }));
  return (
    <Panel title="Cash Runway" accent={runway.months < 9 ? "rose" : "cyan"}
      href="/forecast" linkLabel="scenarios"
      {...runwayPanelContext({ runway } as never)}>
      <div className="mb-3 flex items-end gap-6">
        <div>
          <div className="text-4xl font-semibold text-slate-50 tnum">{runway.months.toFixed(1)}<span className="ml-1 text-base text-slate-400">months</span></div>
          <div className="text-xs text-slate-400">zero-cash {runway.zeroCashDate}</div>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} interval={2} />
          <YAxis hide />
          <Tooltip
            contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
            formatter={(v) => [formatUSD(Number(v) * 100, { compact: true }), "Cash"]}
          />
          <ReferenceLine y={0} stroke="#fb7185" strokeDasharray="4 4" />
          <Area type="monotone" dataKey="cash" stroke="#22d3ee" strokeWidth={2} fill="url(#cashFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </Panel>
  );
}
