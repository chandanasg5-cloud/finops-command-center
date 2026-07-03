"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { Insight } from "@/lib/analyst/types";
import type { QA } from "@/lib/analyst/questions";

const moduleLink: Record<Insight["module"], { href: string; label: string }> = {
  runway: { href: "/forecast", label: "run scenarios" },
  burn: { href: "/transactions", label: "see transactions" },
  vendor: { href: "/vendors", label: "explore vendors" },
  revenue: { href: "/forecast", label: "see forecast" },
  anomaly: { href: "/anomalies", label: "review anomaly" },
};

const sevStyle: Record<Insight["severity"], string> = {
  critical: "border-accent-rose/40 text-accent-rose",
  warning: "border-accent-amber/40 text-accent-amber",
  info: "border-accent-cyan/40 text-accent-cyan",
};

export function AnalystFeed({ insights, qa }: { insights: Insight[]; qa: QA[] }) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="glass relative z-10 p-6">
      <header className="mb-5 flex items-center gap-3">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-emerald opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-emerald" />
        </span>
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-200">AI Analyst</h2>
        <span className="text-xs text-slate-500">— what changed and why</span>
      </header>

      <div className="space-y-3">
        {insights.map((ins, i) => (
          <motion.article
            key={ins.id}
            className={`rounded-xl border-l-2 bg-white/[0.02] p-4 ${sevStyle[ins.severity]}`}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.1 + i * 0.08 }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-semibold text-slate-100">{ins.headline}</h3>
              <span className="text-[10px] uppercase tracking-widest opacity-70">{ins.severity}</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{ins.detail}</p>
            <Link
              href={moduleLink[ins.module].href}
              className="mt-2 inline-block text-[11px] text-slate-500 transition hover:text-accent-cyan"
            >
              {moduleLink[ins.module].label} →
            </Link>
          </motion.article>
        ))}
      </div>

      <div className="mt-6 border-t border-white/5 pt-4">
        <p className="mb-2 text-[11px] uppercase tracking-[0.18em] text-slate-500">Ask the analyst</p>
        <div className="flex flex-wrap gap-2">
          {qa.map((item) => (
            <button
              key={item.question}
              onClick={() => setOpen(open === item.question ? null : item.question)}
              className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition hover:border-accent-cyan/50 hover:text-accent-cyan"
            >
              {item.question}
            </button>
          ))}
        </div>
        <AnimatePresence>
          {open && (
            <motion.p
              key={open}
              className="mt-3 rounded-lg bg-black/30 p-3 text-sm leading-relaxed text-slate-200"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              {qa.find((q) => q.question === open)?.answer}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
