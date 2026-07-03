"use client";
import { useState } from "react";
import type { Transaction } from "@/lib/data/types";
import type { Anomaly } from "@/lib/finance/types";
import { formatUSD } from "@/lib/finance/money";
import { useAnomalyReview } from "../useAnomalyReview";

export interface AnomalyItem {
  anomaly: Anomaly;
  related: Transaction[];
}

const dot: Record<Anomaly["severity"], string> = {
  critical: "bg-accent-rose shadow-[0_0_10px_#fb7185]",
  warning: "bg-accent-amber shadow-[0_0_10px_#fbbf24]",
};

const statusChip: Record<string, string> = {
  open: "bg-accent-cyan/15 text-accent-cyan",
  reviewed: "bg-accent-emerald/15 text-accent-emerald",
  dismissed: "bg-white/5 text-slate-500",
};

const actionCls =
  "rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 transition hover:border-accent-cyan/50 hover:text-accent-cyan";

export function AnomalyQueue({ items }: { items: AnomalyItem[] }) {
  const { statuses, hydrated, setStatus, clearAll } = useAnomalyReview();
  const [expanded, setExpanded] = useState<string | null>(null);

  const reviewed = items.filter((i) => statuses[i.anomaly.id]).length;

  return (
    <section className="glass relative z-10 p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs text-slate-400 tnum">
          {hydrated ? `${items.length - reviewed} open · ${reviewed} handled` : `${items.length} findings`}
        </span>
        {hydrated && reviewed > 0 && (
          <button onClick={clearAll} className={actionCls}>Reset review state</button>
        )}
      </div>

      {items.length === 0 && <p className="py-10 text-center text-sm text-slate-400">No anomalies detected.</p>}

      <div className="space-y-2">
        {items.map(({ anomaly: a, related }) => {
          const status = (hydrated && statuses[a.id]) || "open";
          const isOpen = expanded === a.id;
          return (
            <article
              key={a.id}
              className={`rounded-xl bg-white/[0.02] transition ${status === "dismissed" ? "opacity-50" : ""}`}
            >
              <button
                onClick={() => setExpanded(isOpen ? null : a.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${dot[a.severity]}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-100">{a.vendor}</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">{a.kind}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${statusChip[status]}`}>{status}</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 tnum">{a.date}</span>
                </span>
                <span className="shrink-0 text-sm text-slate-300 tnum">{formatUSD(a.amountCents, { compact: true })}</span>
                <span className="shrink-0 text-xs text-slate-600">{isOpen ? "▴" : "▾"}</span>
              </button>

              {isOpen && (
                <div className="border-t border-white/5 px-4 py-4">
                  <p className="text-sm leading-relaxed text-slate-300">{a.reason}</p>
                  <h4 className="mb-1.5 mt-4 text-[10px] uppercase tracking-[0.18em] text-slate-500">
                    Underlying transactions
                  </h4>
                  <div className="space-y-1">
                    {related.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-2 text-sm">
                        <span className="text-slate-400 tnum">{t.date}</span>
                        <span className="text-xs text-slate-500">{t.category}</span>
                        <span className="text-slate-200 tnum">{formatUSD(t.amountCents)}</span>
                      </div>
                    ))}
                  </div>
                  {hydrated && (
                    <div className="mt-4 flex gap-2">
                      {status === "open" ? (
                        <>
                          <button onClick={() => setStatus(a.id, "reviewed")} className={actionCls}>Mark reviewed</button>
                          <button onClick={() => setStatus(a.id, "dismissed")} className={actionCls}>Dismiss</button>
                        </>
                      ) : (
                        <button onClick={() => setStatus(a.id, null)} className={actionCls}>Reopen</button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
