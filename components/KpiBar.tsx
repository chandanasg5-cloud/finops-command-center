"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import type { Metrics } from "@/lib/finance/metrics";
import { formatUSD } from "@/lib/finance/money";
import { CountUp } from "./ui/CountUp";
import { Sparkline } from "./ui/Sparkline";
import { HoverCard } from "./ui/HoverCard";
import {
  cashContext, runwayContext, netBurnContext, mrrContext,
} from "@/lib/analyst/glossary";

function Card({
  label, valueNode, sub, spark, stroke, delay,
}: {
  label: string; valueNode: React.ReactNode; sub: string;
  spark: number[]; stroke: string; delay: number;
}) {
  return (
    <motion.div
      className="glass relative z-10 flex flex-col gap-2 p-5 transition group-hover:border-accent-cyan/30"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
    >
      <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">{label}</span>
      <span className="text-3xl font-semibold text-slate-50">{valueNode}</span>
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{sub}</span>
        <Sparkline data={spark} stroke={stroke} className="h-8 w-24" />
      </div>
    </motion.div>
  );
}

export function KpiBar({
  metrics, cashSeries, mrrSeries,
}: { metrics: Metrics; cashSeries: number[]; mrrSeries: number[] }) {
  const months = metrics.runway.months;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <HoverCard {...cashContext(metrics)}>
        <Link href="/transactions" className="group block">
          <Card label="Cash on hand" stroke="#22d3ee" delay={0.05} spark={cashSeries}
            valueNode={<CountUp value={metrics.runway.cashCents} format={(n) => formatUSD(n, { compact: true })} />}
            sub="vs $6.0M raised" />
        </Link>
      </HoverCard>
      <HoverCard {...runwayContext(metrics)}>
        <Link href="/forecast" className="group block">
          <Card label="Runway" stroke={months < 9 ? "#fb7185" : "#34d399"} delay={0.12} spark={cashSeries}
            valueNode={<><CountUp value={months} format={(n) => n.toFixed(1)} /> mo</>}
            sub={`zero-cash ${metrics.runway.zeroCashDate ?? "—"}`} />
        </Link>
      </HoverCard>
      <HoverCard {...netBurnContext(metrics)}>
        <Link href="/transactions" className="group block">
          <Card label="Net burn / mo" stroke="#fbbf24" delay={0.19} spark={mrrSeries}
            valueNode={<CountUp value={metrics.runway.netBurnCents} format={(n) => formatUSD(n, { compact: true })} />}
            sub={`${metrics.burn.momChangePct >= 0 ? "+" : ""}${Math.round(metrics.burn.momChangePct * 100)}% MoM`} />
        </Link>
      </HoverCard>
      <HoverCard {...mrrContext(metrics)}>
        <Link href="/forecast" className="group block">
          <Card label="MRR" stroke="#34d399" delay={0.26} spark={mrrSeries}
            valueNode={<CountUp value={metrics.forecast.lastMrrCents} format={(n) => formatUSD(n, { compact: true })} />}
            sub={`+${(metrics.forecast.avgGrowthPct * 100).toFixed(1)}% / mo`} />
        </Link>
      </HoverCard>
    </div>
  );
}
