"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { Category, Transaction } from "@/lib/data/types";
import { filterTransactions, totalCents, transactionMonths } from "@/lib/finance/filters";
import { formatUSD } from "@/lib/finance/money";

const CATEGORIES: (Category | "all")[] = [
  "all", "payroll", "cloud", "marketing", "saas", "contractors", "legal", "office",
];

const inputCls =
  "rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-200 focus:border-accent-cyan/50 focus:outline-none";

export function TransactionsTable({ transactions }: { transactions: Transaction[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");
  const [month, setMonth] = useState("all");
  const [sortKey, setSortKey] = useState<"date" | "amount">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const months = useMemo(() => transactionMonths(transactions), [transactions]);
  const rows = useMemo(
    () => filterTransactions(transactions, { query, category, month, sortKey, sortDir }),
    [transactions, query, category, month, sortKey, sortDir],
  );

  const toggleSort = (key: "date" | "amount") => {
    if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("desc"); }
  };
  const arrow = (key: "date" | "amount") =>
    sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : "";
  const reset = () => { setQuery(""); setCategory("all"); setMonth("all"); };

  return (
    <section className="glass relative z-10 p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search vendor…"
          className={`${inputCls} w-full max-w-xs placeholder:text-slate-600`}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value as Category | "all")} className={inputCls}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c === "all" ? "all categories" : c}</option>
          ))}
        </select>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className={inputCls}>
          <option value="all">all months</option>
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <span className="ml-auto text-xs text-slate-400 tnum">
          {rows.length} transactions · {formatUSD(totalCents(rows), { compact: true })}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-slate-400">No transactions match these filters.</p>
          <button onClick={reset} className="mt-3 rounded-full border border-white/10 px-4 py-1.5 text-xs text-slate-300 transition hover:border-accent-cyan/50 hover:text-accent-cyan">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/5 text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <th className="py-2 pr-4">
                  <button onClick={() => toggleSort("date")} className="uppercase tracking-[0.14em] hover:text-slate-300">
                    Date{arrow("date")}
                  </button>
                </th>
                <th className="py-2 pr-4">Vendor</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 text-right">
                  <button onClick={() => toggleSort("amount")} className="uppercase tracking-[0.14em] hover:text-slate-300">
                    Amount{arrow("amount")}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-b border-white/[0.03] transition hover:bg-white/[0.02]">
                  <td className="py-2 pr-4 text-slate-400 tnum">{t.date}</td>
                  <td className="py-2 pr-4">
                    <Link
                      href={`/vendors?v=${encodeURIComponent(t.vendor)}`}
                      className="text-slate-200 transition hover:text-accent-cyan"
                    >
                      {t.vendor}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                      {t.category}
                    </span>
                  </td>
                  <td className="py-2 text-right text-slate-200 tnum">{formatUSD(t.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
