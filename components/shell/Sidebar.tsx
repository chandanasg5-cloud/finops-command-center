"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAnomalyReview } from "../useAnomalyReview";

const NAV = [
  { href: "/", label: "Overview", glyph: "◉" },
  { href: "/transactions", label: "Transactions", glyph: "≣" },
  { href: "/vendors", label: "Vendors", glyph: "▤" },
  { href: "/forecast", label: "Forecast", glyph: "↗" },
  { href: "/anomalies", label: "Anomalies", glyph: "⚠" },
];

export function Sidebar({
  asOf, anomalyIds, onNavigate,
}: { asOf: string; anomalyIds: string[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { statuses, hydrated } = useAnomalyReview();
  const open = hydrated ? anomalyIds.filter((id) => !statuses[id]).length : 0;

  return (
    <nav className="flex h-full flex-col p-5">
      <div className="mb-8">
        <div className="text-lg font-semibold tracking-tight text-slate-50">Northwind AI</div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-slate-500">FinOps Command Center</div>
      </div>
      <ul className="space-y-1">
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                  active
                    ? "bg-white/[0.06] text-slate-50"
                    : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
                }`}
              >
                <span className="w-4 text-center text-xs opacity-80">{item.glyph}</span>
                {item.label}
                {item.href === "/anomalies" && open > 0 && (
                  <span className="ml-auto rounded-full bg-accent-rose/20 px-2 py-0.5 text-[10px] text-accent-rose tnum">
                    {open}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto pt-6 text-[11px] text-slate-600">
        <div>as of {asOf}</div>
        <div className="text-accent-emerald">● live · synthetic data</div>
      </div>
    </nav>
  );
}
