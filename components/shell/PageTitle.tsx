export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <header className="mb-7">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-50">{title}</h1>
      <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{sub}</p>
    </header>
  );
}
