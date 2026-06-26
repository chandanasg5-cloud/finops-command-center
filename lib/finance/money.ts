export function dollars(cents: number): number {
  return cents / 100;
}

export function formatUSD(cents: number, opts?: { compact?: boolean }): string {
  const d = cents / 100;
  if (opts?.compact) {
    const abs = Math.abs(d);
    if (abs >= 1_000_000) return `$${(d / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `$${(d / 1_000).toFixed(1)}K`;
    return `$${d.toFixed(0)}`;
  }
  return d.toLocaleString("en-US", { style: "currency", currency: "USD" });
}
