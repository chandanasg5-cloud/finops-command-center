import Link from "next/link";
import { HoverCard, type Stat } from "./HoverCard";

const accents: Record<string, string> = {
  cyan: "text-accent-cyan", emerald: "text-accent-emerald",
  amber: "text-accent-amber", rose: "text-accent-rose",
};

export function Panel({
  title, accent = "cyan", className = "", tip, stats, href, linkLabel, children,
}: {
  title: string;
  accent?: "cyan" | "emerald" | "amber" | "rose";
  className?: string;
  tip?: string;
  stats?: Stat[];
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  const heading = (
    <header className="flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${accents[accent]} bg-current shadow-[0_0_12px_currentColor]`} />
      <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">{title}</h2>
    </header>
  );
  return (
    <section className={`glass relative z-10 p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        {tip ? <HoverCard tip={tip} stats={stats} className="inline-block">{heading}</HoverCard> : heading}
        {href && (
          <Link href={href} className="shrink-0 text-[11px] text-slate-500 transition hover:text-accent-cyan">
            {linkLabel ?? "detail"} →
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
