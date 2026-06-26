"use client";

export interface Stat { label: string; value: string }

export function HoverCard({
  tip, stats, children, className = "",
}: {
  tip: string;
  stats?: Stat[];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`group relative ${className}`} tabIndex={0} aria-label={tip}>
      {children}
      <div
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2
                   rounded-xl border border-white/10 bg-slate-900/95 p-3 text-left opacity-0 shadow-xl
                   backdrop-blur transition-opacity duration-150
                   group-hover:opacity-100 group-focus-within:opacity-100"
      >
        <p className="text-xs leading-snug text-slate-200">{tip}</p>
        {stats && stats.length > 0 && (
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-white/10 pt-2">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col">
                <dt className="text-[10px] uppercase tracking-wide text-slate-500">{s.label}</dt>
                <dd className="text-xs font-medium text-slate-100 tnum">{s.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
