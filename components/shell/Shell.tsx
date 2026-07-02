"use client";
import { useState } from "react";
import { Sidebar } from "./Sidebar";

export function Shell({
  asOf, anomalyIds, children,
}: { asOf: string; anomalyIds: string[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-white/5 bg-black/20 lg:block">
        <Sidebar asOf={asOf} anomalyIds={anomalyIds} />
      </aside>

      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-ink/80 px-5 py-3 backdrop-blur lg:hidden">
        <div>
          <span className="text-sm font-semibold text-slate-50">Northwind AI</span>
          <span className="ml-2 text-[10px] uppercase tracking-widest text-slate-500">FinOps</span>
        </div>
        <button
          aria-label="Toggle navigation"
          onClick={() => setOpen(!open)}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300"
        >
          menu
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-white/10 bg-[#0a0f1a]">
            <Sidebar asOf={asOf} anomalyIds={anomalyIds} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-60">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">{children}</div>
        <footer className="pb-6 text-center text-[11px] text-slate-600">
          Synthetic data · deterministic analyst · built as a portfolio demo
        </footer>
      </main>
    </div>
  );
}
