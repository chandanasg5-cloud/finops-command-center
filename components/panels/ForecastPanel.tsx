"use client";
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { MonthPoint } from "@/lib/data/types";
import type { ForecastResult } from "@/lib/finance/types";
import { forecastPanelContext } from "@/lib/analyst/glossary";

export default function ForecastPanel({ months, forecast }: { months: MonthPoint[]; forecast: ForecastResult }) {
  const history = months.slice(-6).map((m) => ({ month: m.month.slice(2), mrr: m.mrrCents / 100 }));
  const future = forecast.projection.map((p) => ({
    month: p.month.slice(2), proj: p.mrrCents / 100, band: [p.lowCents / 100, p.highCents / 100] as [number, number],
  }));
  const data = [...history, ...future];
  return (
    <Panel title="Revenue Forecast" accent="emerald" href="/forecast" linkLabel="scenarios"
      {...forecastPanelContext({ forecast } as never)}>
      <div className="mb-3">
        <div className="text-3xl font-semibold text-slate-50 tnum">{formatUSD(forecast.lastMrrCents, { compact: true })}</div>
        <div className="text-xs text-slate-400">MRR · +{(forecast.avgGrowthPct * 100).toFixed(1)}%/mo · 6-mo proj {formatUSD(forecast.projection[5].mrrCents, { compact: true })}</div>
      </div>
      <ResponsiveContainer width="100%" height={150}>
        <ComposedChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} />
          <YAxis hide />
          <Tooltip contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
            formatter={(v) => formatUSD(Number(v) * 100, { compact: true })} />
          <Area dataKey="band" stroke="none" fill="#34d399" fillOpacity={0.12} />
          <Line type="monotone" dataKey="mrr" stroke="#34d399" strokeWidth={2.5} dot={false} />
          <Line type="monotone" dataKey="proj" stroke="#34d399" strokeWidth={2} strokeDasharray="5 4" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Panel>
  );
}
