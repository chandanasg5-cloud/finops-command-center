import { mulberry32 } from "./rng";
import type { Category, Dataset, MonthPoint, Transaction } from "./types";

const MONTHS = 18;             // 2025-01 .. 2026-06
const SEED = 20260622;
const START_CASH = 70_000_000; // $700k starting cash, in cents

function monthLabel(i: number): string {
  const d = new Date(Date.UTC(2025, 0 + i, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// Recurring vendors per category. Cloud is intentionally singular (AWS) to drive concentration.
const VENDORS: Record<Exclude<Category, "legal">, string[]> = {
  payroll: ["Gusto Payroll"],
  cloud: ["Amazon Web Services"],
  marketing: ["Google Ads", "LinkedIn Ads"],
  saas: ["Salesforce", "Notion", "Datadog", "Slack"],
  contractors: ["Upwork Talent", "Toptal"],
  office: ["WeWork", "Ramp Card"],
};

export function generateDataset(): Dataset {
  const rng = mulberry32(SEED);
  const jitter = (base: number, pct: number) =>
    Math.round(base * (1 + (rng() * 2 - 1) * pct));

  const months: MonthPoint[] = [];
  const transactions: Transaction[] = [];
  let cash = START_CASH;
  let mrr = 40_000_00;

  for (let i = 0; i < MONTHS; i++) {
    const label = monthLabel(i);
    const day = (n: number) => `${label}-${String(n).padStart(2, "0")}`;

    // Revenue: strong early growth (~11%/mo) tapering to a near-stall (~2.5%) at the end.
    const growth = i < 12 ? 0.11 : i < 16 ? 0.06 : 0.025;
    if (i > 0) mrr = Math.round(mrr * (1 + growth));

    const out: Transaction[] = [];
    const push = (vendor: string, category: Category, amountCents: number, dayN: number) =>
      out.push({ id: `${label}-${vendor}-${dayN}-${out.length}`, date: day(dayN), vendor, category, amountCents });

    // Payroll: ramps with headcount; a deliberate step-up for two senior hires in the last 3 months.
    const seniorHires = i >= 15 ? 6_000_00 : 0;
    const payroll = jitter(37_000_00 + i * 1_000_00 + seniorHires, 0.02);
    push("Gusto Payroll", "payroll", payroll, 1);

    // Cloud (AWS): heavy, climbing baseline, then a 3x spike in the final two months —
    // runaway cloud spend makes AWS the single biggest vendor and the concentration risk.
    const cloudBase = 26_000_00 + i * 600_00;
    const cloud = i >= 16 ? jitter(cloudBase * 3, 0.05) : jitter(cloudBase, 0.06);
    push("Amazon Web Services", "cloud", cloud, 3);

    // Marketing
    for (const v of VENDORS.marketing) push(v, "marketing", jitter(7_500_00 + i * 200_00, 0.1), 7);
    // SaaS tools
    for (const v of VENDORS.saas) push(v, "saas", jitter(2_000_00 + i * 40_00, 0.08), 10);
    // Contractors
    for (const v of VENDORS.contractors) push(v, "contractors", jitter(3_500_00, 0.15), 14);
    // Office
    for (const v of VENDORS.office) push(v, "office", jitter(2_800_00, 0.05), 18);

    // One-off legal bill (acquisition diligence) in 2026-04 only.
    if (label === "2026-04") push("Wilson Sonsini LLP", "legal", 38_500_00, 20);

    // Duplicate payment: Salesforce charged twice in 2026-05 (same amount, same month).
    if (label === "2026-05") {
      const sf = out.find(t => t.vendor === "Salesforce");
      if (sf) push("Salesforce", "saas", sf.amountCents, 24);
    }

    const expenses = out.reduce((s, t) => s + t.amountCents, 0);
    const revenue = mrr;
    cash = cash - expenses + revenue;

    transactions.push(...out);
    months.push({ month: label, cashCents: cash, mrrCents: mrr });
  }

  return { asOf: "2026-06-30", months, transactions };
}
