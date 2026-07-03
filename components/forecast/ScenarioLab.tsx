"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dataset } from "@/lib/data/types";
import { BASELINE, computeScenarioOutcome, isBaseline, type ScenarioParams } from "@/lib/scenario/apply";
import { decodeScenario, encodeScenario, LIMITS } from "@/lib/scenario/params";
import { scenarioVerdict } from "@/lib/analyst/scenarioVerdict";
import { formatUSD } from "@/lib/finance/money";

const fmtMo = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)} mo` : "∞");

const verdictStyle = {
  critical: "border-accent-rose/40 text-accent-rose",
  warning: "border-accent-amber/40 text-accent-amber",
  info: "border-accent-cyan/40 text-accent-cyan",
} as const;

function Slider({
  label, value, display, min, max, step, onChange,
}: {
  label: string; value: number; display: string;
  min: number; max: number; step: number; onChange: (n: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{label}</span>
        <span className="text-sm font-semibold text-slate-100 tnum">{display}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </label>
  );
}

export function ScenarioLab({ dataset }: { dataset: Dataset }) {
  const sp = useSearchParams();
  const [params, setParams] = useState<ScenarioParams>(() => decodeScenario(sp));

  useEffect(() => {
    const q = encodeScenario(params);
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  }, [params]);

  const baseline = useMemo(() => computeScenarioOutcome(dataset, BASELINE), [dataset]);
  const scenario = useMemo(() => computeScenarioOutcome(dataset, params), [dataset, params]);
  const verdict = scenarioVerdict(baseline, scenario, params);

  const chart = useMemo(() => {
    const hist = dataset.months.slice(-6).map((m) => ({ month: m.month.slice(2), mrr: m.mrrCents / 100 }));
    const base = new Map(baseline.forecast.projection.map((p) => [p.month, p.mrrCents / 100]));
    const future = scenario.forecast.projection.map((p) => ({
      month: p.month.slice(2),
      base: base.get(p.month),
      scen: p.mrrCents / 100,
    }));
    return [...hist, ...future];
  }, [dataset, baseline, scenario]);

  const set = (patch: Partial<ScenarioParams>) => setParams((prev) => ({ ...prev, ...patch }));
  const last = (o: typeof scenario) => o.forecast.projection[o.forecast.projection.length - 1].mrrCents;

  const compare = [
    {
      label: "Runway",
      base: fmtMo(baseline.runway.months),
      scen: fmtMo(scenario.runway.months),
      good: scenario.runway.months >= baseline.runway.months,
    },
    {
      label: "Zero-cash date",
      base: baseline.runway.zeroCashDate ?? "—",
      scen: scenario.runway.zeroCashDate ?? "never",
      good: (scenario.runway.zeroCashDate ?? "9999") >= (baseline.runway.zeroCashDate ?? "9999"),
    },
    {
      label: "Net burn / mo",
      base: formatUSD(baseline.runway.netBurnCents, { compact: true }),
      scen: formatUSD(scenario.runway.netBurnCents, { compact: true }),
      good: scenario.runway.netBurnCents <= baseline.runway.netBurnCents,
    },
    {
      label: "MRR in 6 mo",
      base: formatUSD(last(baseline), { compact: true }),
      scen: formatUSD(last(scenario), { compact: true }),
      good: last(scenario) >= last(baseline),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="glass relative z-10 p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">Scenario levers</h2>
          {!isBaseline(params) && (
            <button
              onClick={() => setParams(BASELINE)}
              className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 transition hover:border-accent-cyan/50 hover:text-accent-cyan"
            >
              Reset to baseline
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Slider
            label="Go-forward spend" value={params.spendPct}
            display={`${params.spendPct >= 0 ? "+" : ""}${params.spendPct}%`}
            min={-LIMITS.spendPct} max={LIMITS.spendPct} step={1}
            onChange={(n) => set({ spendPct: n })}
          />
          <Slider
            label="MRR growth" value={params.growthDeltaPct}
            display={`${params.growthDeltaPct >= 0 ? "+" : ""}${params.growthDeltaPct}pp / mo`}
            min={-LIMITS.growthDeltaPct} max={LIMITS.growthDeltaPct} step={0.5}
            onChange={(n) => set({ growthDeltaPct: n })}
          />
          <Slider
            label="One-time cash event" value={params.oneTimeCents / 100}
            display={`${params.oneTimeCents >= 0 ? "+" : "−"}${formatUSD(Math.abs(params.oneTimeCents), { compact: true })}`}
            min={-LIMITS.oneTimeCents / 100} max={LIMITS.oneTimeCents / 100} step={25000}
            onChange={(n) => set({ oneTimeCents: Math.round(n) * 100 })}
          />
        </div>
      </section>

      <section className={`glass relative z-10 border-l-2 p-5 ${verdictStyle[verdict.severity]}`}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-semibold text-slate-100">{verdict.headline}</h3>
          <span className="text-[10px] uppercase tracking-widest opacity-70">{verdict.severity}</span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">{verdict.detail}</p>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="glass relative z-10 p-5">
          <h3 className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">Baseline vs scenario</h3>
          <div className="space-y-3">
            {compare.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-slate-400">{row.label}</span>
                <span className="text-right tnum">
                  <span className="text-slate-500">{row.base}</span>
                  <span className="mx-2 text-slate-600">→</span>
                  <span className={row.good ? "text-accent-emerald" : "text-accent-rose"}>{row.scen}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="glass relative z-10 p-5">
          <h3 className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">MRR projection</h3>
          <ResponsiveContainer width="100%" height={180}>
            <ComposedChart data={chart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} />
              <YAxis hide />
              <Tooltip
                contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
                formatter={(v, name) => [
                  formatUSD(Number(v) * 100, { compact: true }),
                  name === "mrr" ? "History" : name === "base" ? "Baseline" : "Scenario",
                ]}
              />
              <Line type="monotone" dataKey="mrr" stroke="#34d399" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="base" stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
              <Line type="monotone" dataKey="scen" stroke="#22d3ee" strokeWidth={2} strokeDasharray="5 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  );
}
