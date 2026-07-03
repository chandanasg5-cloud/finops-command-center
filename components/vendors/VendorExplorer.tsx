"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dataset } from "@/lib/data/types";
import { vendorMonthlySeries, vendorSummaries } from "@/lib/finance/vendorSeries";
import { computeConcentration } from "@/lib/finance/concentration";
import { formatUSD } from "@/lib/finance/money";

export function VendorExplorer({ dataset }: { dataset: Dataset }) {
  const summaries = useMemo(() => vendorSummaries(dataset), [dataset]);
  const concentration = useMemo(() => computeConcentration(dataset), [dataset]);
  const requested = useSearchParams().get("v");
  const [selected, setSelected] = useState(
    requested && summaries.some((s) => s.vendor === requested) ? requested : summaries[0].vendor,
  );

  useEffect(() => {
    window.history.replaceState(null, "", `?v=${encodeURIComponent(selected)}`);
  }, [selected]);

  const detail = summaries.find((s) => s.vendor === selected) ?? summaries[0];
  const series = useMemo(
    () => vendorMonthlySeries(dataset, detail.vendor).map((p) => ({ month: p.month.slice(2), spend: p.amountCents / 100 })),
    [dataset, detail.vendor],
  );
  const txs = useMemo(
    () => dataset.transactions.filter((t) => t.vendor === detail.vendor).sort((a, b) => b.date.localeCompare(a.date)),
    [dataset, detail.vendor],
  );
  const flagged = concentration.vendors.find((v) => v.vendor === detail.vendor)?.flagged ?? false;
  const activeMonths = series.filter((p) => p.spend > 0).length || 1;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,320px)_1fr]">
      <section className="glass relative z-10 p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">All vendors</h2>
          <span className="text-[11px] text-slate-500 tnum">HHI {concentration.hhi.toFixed(2)} · {concentration.label}</span>
        </div>
        <ul className="space-y-1">
          {summaries.map((s) => (
            <li key={s.vendor}>
              <button
                onClick={() => setSelected(s.vendor)}
                aria-pressed={s.vendor === detail.vendor}
                className={`w-full rounded-lg px-3 py-2 text-left transition ${
                  s.vendor === detail.vendor ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm text-slate-200">{s.vendor}</span>
                  <span className="shrink-0 text-xs text-slate-400 tnum">{formatUSD(s.totalCents, { compact: true })}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div className="h-full rounded-full bg-accent-cyan/70" style={{ width: `${Math.max(3, s.share * 100)}%` }} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass relative z-10 p-5">
        <div className="mb-1 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-slate-50">{detail.vendor}</h2>
          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
            {detail.category}
          </span>
          {flagged && (
            <span className="rounded bg-accent-rose/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-accent-rose">
              concentration risk
            </span>
          )}
        </div>
        <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Total spend", value: formatUSD(detail.totalCents, { compact: true }) },
            { label: "Avg / active mo", value: formatUSD(Math.round(detail.totalCents / activeMonths), { compact: true }) },
            { label: "Payments", value: String(detail.txCount) },
            { label: "Share of spend", value: `${(detail.share * 100).toFixed(1)}%` },
          ].map((s) => (
            <div key={s.label}>
              <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{s.label}</div>
              <div className="text-lg font-semibold text-slate-50 tnum">{s.value}</div>
            </div>
          ))}
        </div>

        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="vendorFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} interval={2} />
            <YAxis hide />
            <Tooltip
              contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
              formatter={(v) => [formatUSD(Number(v) * 100, { compact: true }), "Spend"]}
            />
            <Area type="monotone" dataKey="spend" stroke="#22d3ee" strokeWidth={2} fill="url(#vendorFill)" />
          </AreaChart>
        </ResponsiveContainer>

        <h3 className="mb-2 mt-5 text-[11px] uppercase tracking-[0.18em] text-slate-500">Payments</h3>
        <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
          {txs.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2 text-sm">
              <span className="text-slate-400 tnum">{t.date}</span>
              <span className="text-slate-200 tnum">{formatUSD(t.amountCents)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
