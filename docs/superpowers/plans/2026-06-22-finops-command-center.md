# FinOps Command Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a "legendary" finance command center for a fictional startup (Northwind AI) that shows cash runway, burn rate, vendor concentration risk, revenue forecasts, and payment anomalies, with a deterministic AI analyst that explains what changed and why.

**Architecture:** Four one-directional layers — a deterministic synthetic **data** layer, a pure unit-tested **finance engine**, a rule-based **analyst** that ranks insights from metrics + deltas, and a dark, animated **UI** of module panels. Data flows in one direction: data → finance → analyst → UI.

**Tech Stack:** Next.js (App Router) + React + TypeScript + Tailwind CSS v3, Recharts (charts), Framer Motion (motion), Vitest (tests).

## Global Constraints

- Runtime config: **zero** — `npm run dev` must work with no API keys or env vars.
- TypeScript everywhere; `strict` mode on.
- All money stored as **integer cents** in data + engine; format to dollars only at the UI edge.
- The finance engine (`lib/finance/`) and analyst (`lib/analyst/`) are **pure** — no React, no I/O, no `Date.now()` (the dataset carries its own "as-of" date `2026-06-30`).
- Dataset is **deterministic** (seeded RNG) — identical numbers on every run.
- Dark "command center" aesthetic: slate background, cyan/emerald/amber severity accents, monospace tabular numbers, glassmorphic panels.
- Motion is first-class but must respect `prefers-reduced-motion`.
- Tests run with `npx vitest run`.

---

## File Structure

```
lib/data/types.ts          Shared domain types (Transaction, Dataset, etc.)
lib/data/rng.ts            Seeded deterministic RNG (mulberry32)
lib/data/generate.ts       Deterministic Northwind dataset generator
lib/data/dataset.ts        Exports the single generated dataset instance

lib/finance/types.ts       Metric result types
lib/finance/money.ts       Cents<->dollar helpers + formatters
lib/finance/runway.ts      Cash runway + zero-cash date
lib/finance/burn.ts        Gross/net burn, MoM delta, category breakdown
lib/finance/concentration.ts  Vendor spend %, HHI, threshold flags
lib/finance/forecast.ts    MRR trend, growth rate, 6-month projection + band
lib/finance/anomalies.ts   Duplicate / spike / outlier detection
lib/finance/metrics.ts     computeMetrics(dataset) -> all metrics in one object

lib/analyst/types.ts       Insight type
lib/analyst/insights.ts    Ranked insights from metrics
lib/analyst/questions.ts   Preset Q&A

components/ui/Panel.tsx     Glass panel shell
components/ui/CountUp.tsx   Animated number count-up (reduced-motion aware)
components/ui/Sparkline.tsx Tiny inline sparkline
components/KpiBar.tsx       Top 4 stat cards
components/AnalystFeed.tsx  Hero insight feed + preset Q&A
components/panels/RunwayPanel.tsx
components/panels/BurnPanel.tsx
components/panels/VendorPanel.tsx
components/panels/ForecastPanel.tsx
components/panels/AnomaliesPanel.tsx

app/layout.tsx             Root layout + fonts
app/globals.css            Tailwind + theme tokens + ambient background
app/page.tsx               Command center composition
```

---

## Task 1: Project scaffold + tooling

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `postcss.config.mjs`, `tailwind.config.ts`, `vitest.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`
- Test: `lib/smoke.test.ts`

**Interfaces:**
- Produces: a runnable Next.js app and a working `npx vitest run`.

- [ ] **Step 1: Scaffold deps and config**

Run from project root (`/Users/chandanagowda/Desktop/finops`):

```bash
npm init -y
npm install next@14 react@18 react-dom@18 recharts framer-motion
npm install -D typescript @types/react @types/node @types/react-dom tailwindcss@3 postcss autoprefixer vitest
```

Overwrite `package.json` `"scripts"` with:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run"
  }
}
```

- [ ] **Step 2: Write config files**

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`next.config.mjs`:

```js
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
```

`postcss.config.mjs`:

```js
export default { plugins: { tailwindcss: {}, autoprefixer: {} } };
```

`tailwind.config.ts`:

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { mono: ["var(--font-mono)", "monospace"] },
      colors: {
        ink: "#05070d",
        panel: "rgba(18,24,38,0.6)",
        accent: { cyan: "#22d3ee", emerald: "#34d399", amber: "#fbbf24", rose: "#fb7185" },
      },
    },
  },
  plugins: [],
};
export default config;
```

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["lib/**/*.test.ts"] } });
```

- [ ] **Step 3: Write minimal app shell**

`app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root { --font-mono: "JetBrains Mono", ui-monospace, monospace; }
html, body { background: #05070d; color: #e5e7eb; }
```

`app/layout.tsx`:

```tsx
import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Northwind AI — Command Center" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

`app/page.tsx`:

```tsx
export default function Page() {
  return <main className="p-10 font-mono">Command Center booting…</main>;
}
```

- [ ] **Step 4: Write smoke test**

`lib/smoke.test.ts`:

```ts
import { expect, test } from "vitest";
test("toolchain works", () => { expect(1 + 1).toBe(2); });
```

- [ ] **Step 5: Verify test + dev build**

Run: `npx vitest run`
Expected: 1 passed.

Run: `npm run build`
Expected: build completes without errors.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: scaffold Next.js + Tailwind + Vitest"
```

---

## Task 2: Domain types + seeded RNG

**Files:**
- Create: `lib/data/types.ts`, `lib/data/rng.ts`
- Test: `lib/data/rng.test.ts`

**Interfaces:**
- Produces:
  - `Category = "payroll" | "cloud" | "marketing" | "saas" | "contractors" | "legal" | "office"`
  - `interface Transaction { id: string; date: string; vendor: string; category: Category; amountCents: number }`
  - `interface MonthPoint { month: string; cashCents: number; mrrCents: number }` (`month` is `"YYYY-MM"`)
  - `interface Dataset { asOf: string; months: MonthPoint[]; transactions: Transaction[] }`
  - `mulberry32(seed: number): () => number` — returns a function yielding floats in `[0,1)`.

- [ ] **Step 1: Write the failing test**

`lib/data/rng.test.ts`:

```ts
import { expect, test } from "vitest";
import { mulberry32 } from "./rng";

test("mulberry32 is deterministic for a fixed seed", () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const seqA = [a(), a(), a()];
  const seqB = [b(), b(), b()];
  expect(seqA).toEqual(seqB);
  for (const v of seqA) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
});

test("different seeds diverge", () => {
  expect(mulberry32(1)()).not.toBe(mulberry32(2)());
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/data/rng.test.ts`
Expected: FAIL — cannot find module `./rng`.

- [ ] **Step 3: Write the types and RNG**

`lib/data/types.ts`:

```ts
export type Category =
  | "payroll" | "cloud" | "marketing" | "saas" | "contractors" | "legal" | "office";

export interface Transaction {
  id: string;
  date: string;        // YYYY-MM-DD
  vendor: string;
  category: Category;
  amountCents: number; // positive = money out
}

export interface MonthPoint {
  month: string;       // YYYY-MM
  cashCents: number;   // cash balance at month end
  mrrCents: number;    // recurring revenue that month
}

export interface Dataset {
  asOf: string;        // YYYY-MM-DD
  months: MonthPoint[];
  transactions: Transaction[];
}
```

`lib/data/rng.ts`:

```ts
// Deterministic PRNG — same seed always yields the same sequence.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/data/rng.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/data/types.ts lib/data/rng.ts lib/data/rng.test.ts
git commit -m "feat: domain types and seeded RNG"
```

---

## Task 3: Deterministic Northwind dataset generator

**Files:**
- Create: `lib/data/generate.ts`, `lib/data/dataset.ts`
- Test: `lib/data/generate.test.ts`

**Interfaces:**
- Consumes: `mulberry32`, all `lib/data/types.ts` types.
- Produces:
  - `generateDataset(): Dataset` — 18 months `2025-01`..`2026-06`, `asOf = "2026-06-30"`.
  - `dataset: Dataset` (the single shared instance) from `lib/data/dataset.ts`.

The generator must encode the spec story: starting cash $6M draining to ~$2.1M; MRR ~$40k→~$180k with stalling recent growth; payroll stepping up; a 3× AWS spike in the last two months; one duplicate vendor payment; a one-off legal bill.

- [ ] **Step 1: Write the failing test (story invariants)**

`lib/data/generate.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "./generate";

const ds = generateDataset();

test("spans 18 months ending 2026-06", () => {
  expect(ds.months).toHaveLength(18);
  expect(ds.months[0].month).toBe("2025-01");
  expect(ds.months[17].month).toBe("2026-06");
  expect(ds.asOf).toBe("2026-06-30");
});

test("cash drains from ~$6M to ~$2.1M", () => {
  expect(ds.months[0].cashCents).toBeGreaterThan(580_000_00);
  const last = ds.months[17].cashCents;
  expect(last).toBeGreaterThan(180_000_00);
  expect(last).toBeLessThan(240_000_00);
});

test("MRR grows from ~$40k to ~$180k", () => {
  expect(ds.months[0].mrrCents).toBeLessThan(50_000_00);
  expect(ds.months[17].mrrCents).toBeGreaterThan(160_000_00);
  expect(ds.months[17].mrrCents).toBeLessThan(200_000_00);
});

test("AWS spikes ~3x in the final month vs three months earlier", () => {
  const aws = (m: string) =>
    ds.transactions.filter(t => t.vendor === "Amazon Web Services" && t.date.startsWith(m))
      .reduce((s, t) => s + t.amountCents, 0);
  expect(aws("2026-06")).toBeGreaterThan(aws("2026-03") * 2.5);
});

test("contains exactly one duplicate payment (same vendor+amount+month)", () => {
  const seen = new Map<string, number>();
  for (const t of ds.transactions) {
    const key = `${t.date.slice(0, 7)}|${t.vendor}|${t.amountCents}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dupes = [...seen.values()].filter(n => n > 1);
  expect(dupes).toHaveLength(1);
});

test("contains a one-off legal bill in the recent quarter", () => {
  const legal = ds.transactions.filter(t => t.category === "legal");
  expect(legal.length).toBe(1);
  expect(legal[0].amountCents).toBeGreaterThan(30_000_00);
});

test("is deterministic", () => {
  expect(generateDataset()).toEqual(generateDataset());
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/data/generate.test.ts`
Expected: FAIL — cannot find module `./generate`.

- [ ] **Step 3: Write the generator**

`lib/data/generate.ts`:

```ts
import { mulberry32 } from "./rng";
import type { Category, Dataset, MonthPoint, Transaction } from "./types";

const MONTHS = 18;            // 2025-01 .. 2026-06
const SEED = 20260622;
const START_CASH = 600_000_00; // $6.0M raise, in cents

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
    const seniorHires = i >= 15 ? 45_000_00 : 0;
    const payroll = jitter(150_000_00 + i * 4_500_00 + seniorHires, 0.02);
    push("Gusto Payroll", "payroll", payroll, 1);

    // Cloud (AWS): ~$18k baseline, climbing, then a 3x spike in the final two months.
    const cloudBase = 18_000_00 + i * 600_00;
    const cloud = i >= 16 ? jitter(cloudBase * 3, 0.05) : jitter(cloudBase, 0.06);
    push("Amazon Web Services", "cloud", cloud, 3);

    // Marketing
    for (const v of VENDORS.marketing) push(v, "marketing", jitter(22_000_00 + i * 700_00, 0.1), 7);
    // SaaS tools
    for (const v of VENDORS.saas) push(v, "saas", jitter(6_500_00 + i * 120_00, 0.08), 10);
    // Contractors
    for (const v of VENDORS.contractors) push(v, "contractors", jitter(12_000_00, 0.15), 14);
    // Office
    for (const v of VENDORS.office) push(v, "office", jitter(9_000_00, 0.05), 18);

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
```

`lib/data/dataset.ts`:

```ts
import { generateDataset } from "./generate";
export const dataset = generateDataset();
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/data/generate.test.ts`
Expected: all passed. If the cash-range assertions fail, adjust the payroll base/ramp constants so month 17 cash lands in $1.8M–$2.4M, then re-run. Do not weaken the assertions.

- [ ] **Step 5: Commit**

```bash
git add lib/data/generate.ts lib/data/dataset.ts lib/data/generate.test.ts
git commit -m "feat: deterministic Northwind dataset generator"
```

---

## Task 4: Money helpers

**Files:**
- Create: `lib/finance/money.ts`
- Test: `lib/finance/money.test.ts`

**Interfaces:**
- Produces:
  - `formatUSD(cents: number, opts?: { compact?: boolean }): string` — `1234567` → `"$12,345.67"`; compact → `"$12.3K"`/`"$1.2M"`.
  - `dollars(cents: number): number` — cents → dollars float.

- [ ] **Step 1: Write the failing test**

`lib/finance/money.test.ts`:

```ts
import { expect, test } from "vitest";
import { formatUSD, dollars } from "./money";

test("formats cents as USD", () => {
  expect(formatUSD(1234567)).toBe("$12,345.67");
  expect(formatUSD(0)).toBe("$0.00");
});

test("compact formatting", () => {
  expect(formatUSD(120_000_00, { compact: true })).toBe("$120.0K");
  expect(formatUSD(2_100_000_00, { compact: true })).toBe("$2.1M");
});

test("dollars converts cents", () => {
  expect(dollars(250)).toBe(2.5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/money.test.ts`
Expected: FAIL — cannot find module `./money`.

- [ ] **Step 3: Write the implementation**

`lib/finance/money.ts`:

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/money.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/money.ts lib/finance/money.test.ts
git commit -m "feat: money formatting helpers"
```

---

## Task 5: Runway engine

**Files:**
- Create: `lib/finance/types.ts`, `lib/finance/runway.ts`
- Test: `lib/finance/runway.test.ts`

**Interfaces:**
- Consumes: `Dataset`, `Transaction`, `MonthPoint`.
- Produces (in `lib/finance/types.ts`, extended by later tasks):
  - `interface RunwayResult { cashCents: number; netBurnCents: number; months: number; zeroCashDate: string | null }`
- Produces (in `runway.ts`):
  - `monthExpensesCents(ds: Dataset, month: string): number`
  - `computeRunway(ds: Dataset): RunwayResult` — uses the **last 3 months' average net burn**; `months = Infinity`-safe (if net burn ≤ 0, `months = Infinity`, `zeroCashDate = null`).

- [ ] **Step 1: Write the failing test**

`lib/finance/runway.test.ts`:

```ts
import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeRunway, monthExpensesCents } from "./runway";

function makeDs(): Dataset {
  return {
    asOf: "2026-06-30",
    months: [
      { month: "2026-04", cashCents: 1_000_000_00, mrrCents: 100_00 },
      { month: "2026-05", cashCents: 800_000_00, mrrCents: 100_00 },
      { month: "2026-06", cashCents: 600_000_00, mrrCents: 100_00 },
    ],
    transactions: [
      { id: "a", date: "2026-04-01", vendor: "X", category: "office", amountCents: 200_100_00 },
      { id: "b", date: "2026-05-01", vendor: "X", category: "office", amountCents: 200_100_00 },
      { id: "c", date: "2026-06-01", vendor: "X", category: "office", amountCents: 200_100_00 },
    ],
  };
}

test("sums a month's expenses", () => {
  expect(monthExpensesCents(makeDs(), "2026-06")).toBe(200_100_00);
});

test("runway = cash / avg net burn over last 3 months", () => {
  const r = computeRunway(makeDs());
  // net burn each month = 200_100_00 - 100_00 = 200_000_00; cash 600_000_00 -> 3 months
  expect(r.netBurnCents).toBe(200_000_00);
  expect(r.months).toBeCloseTo(3, 5);
  expect(r.zeroCashDate).toBe("2026-09-30");
});

test("profitable company has infinite runway", () => {
  const ds = makeDs();
  ds.transactions = ds.transactions.map(t => ({ ...t, amountCents: 0 }));
  const r = computeRunway(ds);
  expect(r.months).toBe(Infinity);
  expect(r.zeroCashDate).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/runway.test.ts`
Expected: FAIL — cannot find module `./runway`.

- [ ] **Step 3: Write the implementation**

`lib/finance/types.ts`:

```ts
export interface RunwayResult {
  cashCents: number;
  netBurnCents: number;   // avg net monthly burn (outflow - revenue), >0 means losing money
  months: number;         // Infinity if not burning
  zeroCashDate: string | null;
}
```

`lib/finance/runway.ts`:

```ts
import type { Dataset } from "../data/types";
import type { RunwayResult } from "./types";

export function monthExpensesCents(ds: Dataset, month: string): number {
  return ds.transactions
    .filter(t => t.date.startsWith(month))
    .reduce((s, t) => s + t.amountCents, 0);
}

function addMonthsEndOfMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n + 1, 0)); // day 0 of next month = last day
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function computeRunway(ds: Dataset): RunwayResult {
  const recent = ds.months.slice(-3);
  const netBurns = recent.map(m => monthExpensesCents(ds, m.month) - m.mrrCents);
  const netBurnCents = Math.round(netBurns.reduce((a, b) => a + b, 0) / netBurns.length);
  const cashCents = ds.months[ds.months.length - 1].cashCents;

  if (netBurnCents <= 0) {
    return { cashCents, netBurnCents, months: Infinity, zeroCashDate: null };
  }
  const months = cashCents / netBurnCents;
  const zeroCashDate = addMonthsEndOfMonth(ds.months[ds.months.length - 1].month, Math.floor(months));
  return { cashCents, netBurnCents, months, zeroCashDate };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/runway.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/types.ts lib/finance/runway.ts lib/finance/runway.test.ts
git commit -m "feat: cash runway engine"
```

---

## Task 6: Burn rate engine

**Files:**
- Modify: `lib/finance/types.ts` (append types)
- Create: `lib/finance/burn.ts`
- Test: `lib/finance/burn.test.ts`

**Interfaces:**
- Consumes: `Dataset`, `monthExpensesCents` from `./runway`.
- Produces (append to `lib/finance/types.ts`):
  - `interface CategorySpend { category: string; amountCents: number }`
  - `interface BurnResult { grossBurnCents: number; netBurnCents: number; momChangePct: number; byCategory: CategorySpend[] }`
- Produces (`burn.ts`):
  - `computeBurn(ds: Dataset): BurnResult` — gross = latest month's expenses; net = expenses − mrr; `momChangePct` = net burn change vs the prior month (e.g. `0.4` = +40%); `byCategory` sorted desc by amount for the latest month.

- [ ] **Step 1: Write the failing test**

`lib/finance/burn.test.ts`:

```ts
import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeBurn } from "./burn";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-05", cashCents: 500_000_00, mrrCents: 100_000_00 },
    { month: "2026-06", cashCents: 300_000_00, mrrCents: 120_000_00 },
  ],
  transactions: [
    { id: "1", date: "2026-05-01", vendor: "P", category: "payroll", amountCents: 200_000_00 },
    { id: "2", date: "2026-06-01", vendor: "P", category: "payroll", amountCents: 250_000_00 },
    { id: "3", date: "2026-06-03", vendor: "A", category: "cloud", amountCents: 50_000_00 },
  ],
};

test("computes gross and net burn for latest month", () => {
  const b = computeBurn(ds);
  expect(b.grossBurnCents).toBe(300_000_00);          // 250k + 50k
  expect(b.netBurnCents).toBe(180_000_00);            // 300k - 120k
});

test("MoM net burn change percent", () => {
  // prior net burn = 200k - 100k = 100k; current = 180k; change = +0.8
  expect(computeBurn(ds).momChangePct).toBeCloseTo(0.8, 5);
});

test("category breakdown is sorted desc", () => {
  const cats = computeBurn(ds).byCategory;
  expect(cats[0]).toEqual({ category: "payroll", amountCents: 250_000_00 });
  expect(cats[1]).toEqual({ category: "cloud", amountCents: 50_000_00 });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/burn.test.ts`
Expected: FAIL — cannot find module `./burn`.

- [ ] **Step 3: Write the implementation**

Append to `lib/finance/types.ts`:

```ts
export interface CategorySpend { category: string; amountCents: number }
export interface BurnResult {
  grossBurnCents: number;
  netBurnCents: number;
  momChangePct: number;
  byCategory: CategorySpend[];
}
```

`lib/finance/burn.ts`:

```ts
import type { Dataset } from "../data/types";
import type { BurnResult, CategorySpend } from "./types";
import { monthExpensesCents } from "./runway";

export function computeBurn(ds: Dataset): BurnResult {
  const last = ds.months[ds.months.length - 1];
  const prev = ds.months[ds.months.length - 2];

  const grossBurnCents = monthExpensesCents(ds, last.month);
  const netBurnCents = grossBurnCents - last.mrrCents;

  const prevNet = prev ? monthExpensesCents(ds, prev.month) - prev.mrrCents : netBurnCents;
  const momChangePct = prevNet !== 0 ? (netBurnCents - prevNet) / prevNet : 0;

  const map = new Map<string, number>();
  for (const t of ds.transactions.filter(t => t.date.startsWith(last.month))) {
    map.set(t.category, (map.get(t.category) ?? 0) + t.amountCents);
  }
  const byCategory: CategorySpend[] = [...map.entries()]
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents);

  return { grossBurnCents, netBurnCents, momChangePct, byCategory };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/burn.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/types.ts lib/finance/burn.ts lib/finance/burn.test.ts
git commit -m "feat: burn rate engine"
```

---

## Task 7: Vendor concentration engine (HHI)

**Files:**
- Modify: `lib/finance/types.ts` (append)
- Create: `lib/finance/concentration.ts`
- Test: `lib/finance/concentration.test.ts`

**Interfaces:**
- Consumes: `Dataset`.
- Produces (append to types):
  - `interface VendorShare { vendor: string; amountCents: number; share: number; flagged: boolean }`
  - `interface ConcentrationResult { vendors: VendorShare[]; hhi: number; label: "Diversified" | "Moderate" | "Concentrated"; windowMonths: number }`
- Produces (`concentration.ts`):
  - `computeConcentration(ds: Dataset, windowMonths = 3, flagThreshold = 0.25): ConcentrationResult` — aggregates the last `windowMonths` of spend by vendor; `share` = vendor/total; `hhi` = sum of `share^2` (0–1); label: `<0.15` Diversified, `<0.25` Moderate, else Concentrated; `flagged` = `share > flagThreshold`. Vendors sorted desc by amount.

- [ ] **Step 1: Write the failing test**

`lib/finance/concentration.test.ts`:

```ts
import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeConcentration } from "./concentration";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-04", cashCents: 0, mrrCents: 0 },
    { month: "2026-05", cashCents: 0, mrrCents: 0 },
    { month: "2026-06", cashCents: 0, mrrCents: 0 },
  ],
  transactions: [
    { id: "1", date: "2026-06-01", vendor: "Big", category: "payroll", amountCents: 600_00 },
    { id: "2", date: "2026-06-01", vendor: "Small1", category: "saas", amountCents: 200_00 },
    { id: "3", date: "2026-06-01", vendor: "Small2", category: "saas", amountCents: 200_00 },
  ],
};

test("computes vendor shares and flags concentration over threshold", () => {
  const c = computeConcentration(ds);
  expect(c.vendors[0].vendor).toBe("Big");
  expect(c.vendors[0].share).toBeCloseTo(0.6, 5);
  expect(c.vendors[0].flagged).toBe(true);
  expect(c.vendors[1].flagged).toBe(false);
});

test("HHI and label", () => {
  // 0.6^2 + 0.2^2 + 0.2^2 = 0.44 -> Concentrated
  const c = computeConcentration(ds);
  expect(c.hhi).toBeCloseTo(0.44, 5);
  expect(c.label).toBe("Concentrated");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/concentration.test.ts`
Expected: FAIL — cannot find module `./concentration`.

- [ ] **Step 3: Write the implementation**

Append to `lib/finance/types.ts`:

```ts
export interface VendorShare {
  vendor: string;
  amountCents: number;
  share: number;
  flagged: boolean;
}
export interface ConcentrationResult {
  vendors: VendorShare[];
  hhi: number;
  label: "Diversified" | "Moderate" | "Concentrated";
  windowMonths: number;
}
```

`lib/finance/concentration.ts`:

```ts
import type { Dataset } from "../data/types";
import type { ConcentrationResult, VendorShare } from "./types";

export function computeConcentration(
  ds: Dataset,
  windowMonths = 3,
  flagThreshold = 0.25,
): ConcentrationResult {
  const window = ds.months.slice(-windowMonths).map(m => m.month);
  const inWindow = ds.transactions.filter(t => window.includes(t.date.slice(0, 7)));

  const map = new Map<string, number>();
  for (const t of inWindow) map.set(t.vendor, (map.get(t.vendor) ?? 0) + t.amountCents);
  const total = [...map.values()].reduce((a, b) => a + b, 0) || 1;

  const vendors: VendorShare[] = [...map.entries()]
    .map(([vendor, amountCents]) => {
      const share = amountCents / total;
      return { vendor, amountCents, share, flagged: share > flagThreshold };
    })
    .sort((a, b) => b.amountCents - a.amountCents);

  const hhi = vendors.reduce((s, v) => s + v.share * v.share, 0);
  const label = hhi < 0.15 ? "Diversified" : hhi < 0.25 ? "Moderate" : "Concentrated";

  return { vendors, hhi, label, windowMonths };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/concentration.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/types.ts lib/finance/concentration.ts lib/finance/concentration.test.ts
git commit -m "feat: vendor concentration (HHI) engine"
```

---

## Task 8: Revenue forecast engine

**Files:**
- Modify: `lib/finance/types.ts` (append)
- Create: `lib/finance/forecast.ts`
- Test: `lib/finance/forecast.test.ts`

**Interfaces:**
- Consumes: `Dataset`.
- Produces (append to types):
  - `interface ForecastPoint { month: string; mrrCents: number; lowCents: number; highCents: number }`
  - `interface ForecastResult { lastMrrCents: number; avgGrowthPct: number; projection: ForecastPoint[] }`
- Produces (`forecast.ts`):
  - `computeForecast(ds: Dataset, horizon = 6): ForecastResult` — `avgGrowthPct` = mean of the last 3 month-over-month MRR growth rates; projects `horizon` future months compounding at that rate; confidence band widens with horizon: `low/high = mrr * (1 ∓ 0.04 * step)`.

- [ ] **Step 1: Write the failing test**

`lib/finance/forecast.test.ts`:

```ts
import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { computeForecast } from "./forecast";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-03", cashCents: 0, mrrCents: 100_00 },
    { month: "2026-04", cashCents: 0, mrrCents: 110_00 },
    { month: "2026-05", cashCents: 0, mrrCents: 121_00 },
    { month: "2026-06", cashCents: 0, mrrCents: 133_10 },
  ],
  transactions: [],
};

test("avg growth ~10% from last 3 deltas", () => {
  expect(computeForecast(ds).avgGrowthPct).toBeCloseTo(0.1, 4);
});

test("projects horizon months compounding from last MRR", () => {
  const f = computeForecast(ds, 6);
  expect(f.projection).toHaveLength(6);
  expect(f.projection[0].month).toBe("2026-07");
  expect(f.projection[0].mrrCents).toBeCloseTo(133_10 * 1.1, 0);
  expect(f.projection[5].month).toBe("2026-12");
});

test("confidence band widens with horizon", () => {
  const f = computeForecast(ds, 6);
  const w0 = f.projection[0].highCents - f.projection[0].lowCents;
  const w5 = f.projection[5].highCents - f.projection[5].lowCents;
  expect(w5).toBeGreaterThan(w0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/forecast.test.ts`
Expected: FAIL — cannot find module `./forecast`.

- [ ] **Step 3: Write the implementation**

Append to `lib/finance/types.ts`:

```ts
export interface ForecastPoint {
  month: string;
  mrrCents: number;
  lowCents: number;
  highCents: number;
}
export interface ForecastResult {
  lastMrrCents: number;
  avgGrowthPct: number;
  projection: ForecastPoint[];
}
```

`lib/finance/forecast.ts`:

```ts
import type { Dataset } from "../data/types";
import type { ForecastPoint, ForecastResult } from "./types";

function nextMonth(month: string, step: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + step, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function computeForecast(ds: Dataset, horizon = 6): ForecastResult {
  const mrr = ds.months.map(m => m.mrrCents);
  const deltas: number[] = [];
  for (let i = Math.max(1, mrr.length - 3); i < mrr.length; i++) {
    deltas.push(mrr[i] / mrr[i - 1] - 1);
  }
  const avgGrowthPct = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;

  const lastMonth = ds.months[ds.months.length - 1].month;
  const lastMrrCents = mrr[mrr.length - 1];

  const projection: ForecastPoint[] = [];
  let value = lastMrrCents;
  for (let step = 1; step <= horizon; step++) {
    value = value * (1 + avgGrowthPct);
    const mrrCents = Math.round(value);
    const band = 0.04 * step;
    projection.push({
      month: nextMonth(lastMonth, step),
      mrrCents,
      lowCents: Math.round(mrrCents * (1 - band)),
      highCents: Math.round(mrrCents * (1 + band)),
    });
  }
  return { lastMrrCents, avgGrowthPct, projection };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/forecast.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/types.ts lib/finance/forecast.ts lib/finance/forecast.test.ts
git commit -m "feat: revenue forecast engine"
```

---

## Task 9: Payment anomaly engine

**Files:**
- Modify: `lib/finance/types.ts` (append)
- Create: `lib/finance/anomalies.ts`
- Test: `lib/finance/anomalies.test.ts`

**Interfaces:**
- Consumes: `Dataset`, `Transaction`.
- Produces (append to types):
  - `type AnomalyKind = "duplicate" | "spike" | "outlier"`
  - `interface Anomaly { kind: AnomalyKind; severity: "critical" | "warning"; vendor: string; date: string; amountCents: number; reason: string }`
- Produces (`anomalies.ts`):
  - `detectAnomalies(ds: Dataset): Anomaly[]` — sorted by severity (critical first) then date desc. Rules:
    - **duplicate** (critical): same vendor + same `amountCents` + same month appearing more than once.
    - **spike** (warning): a vendor's latest-month total ≥ 2.5× its trailing average (using months where it appears).
    - **outlier** (warning): a single transaction whose amount is > mean + 3·stdev of all transactions in its category.
  - De-duplicate so one transaction yields at most one anomaly (priority: duplicate > spike > outlier).

- [ ] **Step 1: Write the failing test**

`lib/finance/anomalies.test.ts`:

```ts
import { expect, test } from "vitest";
import type { Dataset } from "../data/types";
import { detectAnomalies } from "./anomalies";
import { generateDataset } from "../data/generate";

const ds: Dataset = {
  asOf: "2026-06-30",
  months: [
    { month: "2026-05", cashCents: 0, mrrCents: 0 },
    { month: "2026-06", cashCents: 0, mrrCents: 0 },
  ],
  transactions: [
    { id: "1", date: "2026-05-01", vendor: "Salesforce", category: "saas", amountCents: 650_00 },
    { id: "2", date: "2026-05-24", vendor: "Salesforce", category: "saas", amountCents: 650_00 },
    { id: "3", date: "2026-05-02", vendor: "Notion", category: "saas", amountCents: 650_00 },
    { id: "4", date: "2026-06-02", vendor: "Notion", category: "saas", amountCents: 650_00 },
  ],
};

test("detects a duplicate as critical", () => {
  const a = detectAnomalies(ds);
  const dup = a.find(x => x.kind === "duplicate");
  expect(dup).toBeDefined();
  expect(dup!.vendor).toBe("Salesforce");
  expect(dup!.severity).toBe("critical");
});

test("the real dataset surfaces the AWS spike and the Salesforce duplicate", () => {
  const a = detectAnomalies(generateDataset());
  expect(a.some(x => x.kind === "duplicate" && x.vendor === "Salesforce")).toBe(true);
  expect(a.some(x => x.kind === "spike" && x.vendor === "Amazon Web Services")).toBe(true);
  expect(a[0].severity).toBe("critical"); // sorted critical-first
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/anomalies.test.ts`
Expected: FAIL — cannot find module `./anomalies`.

- [ ] **Step 3: Write the implementation**

Append to `lib/finance/types.ts`:

```ts
export type AnomalyKind = "duplicate" | "spike" | "outlier";
export interface Anomaly {
  kind: AnomalyKind;
  severity: "critical" | "warning";
  vendor: string;
  date: string;
  amountCents: number;
  reason: string;
}
```

`lib/finance/anomalies.ts`:

```ts
import type { Dataset, Transaction } from "../data/types";
import type { Anomaly } from "./types";
import { formatUSD } from "./money";

const month = (t: Transaction) => t.date.slice(0, 7);

export function detectAnomalies(ds: Dataset): Anomaly[] {
  const claimed = new Set<string>();          // transaction ids already explained
  const anomalies: Anomaly[] = [];
  const latestMonth = ds.months[ds.months.length - 1].month;

  // 1. Duplicates: same vendor + amount + month, more than once.
  const groups = new Map<string, Transaction[]>();
  for (const t of ds.transactions) {
    const key = `${month(t)}|${t.vendor}|${t.amountCents}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(t);
  }
  for (const list of groups.values()) {
    if (list.length > 1) {
      const t = list[list.length - 1];
      claimed.add(t.id);
      anomalies.push({
        kind: "duplicate", severity: "critical", vendor: t.vendor, date: t.date,
        amountCents: t.amountCents,
        reason: `Charged ${list.length}× for ${formatUSD(t.amountCents)} in ${month(t)} — likely a duplicate payment.`,
      });
    }
  }

  // 2. Spikes: a vendor's latest-month total >= 2.5x its trailing monthly average.
  const byVendorMonth = new Map<string, Map<string, number>>();
  for (const t of ds.transactions) {
    const m = byVendorMonth.get(t.vendor) ?? byVendorMonth.set(t.vendor, new Map()).get(t.vendor)!;
    m.set(month(t), (m.get(month(t)) ?? 0) + t.amountCents);
  }
  for (const [vendor, months] of byVendorMonth) {
    const latest = months.get(latestMonth);
    if (latest === undefined) continue;
    const priors = [...months.entries()].filter(([m]) => m !== latestMonth).map(([, v]) => v);
    if (priors.length < 2) continue;
    const avg = priors.reduce((a, b) => a + b, 0) / priors.length;
    if (avg > 0 && latest >= avg * 2.5) {
      anomalies.push({
        kind: "spike", severity: "warning", vendor, date: `${latestMonth}-28`,
        amountCents: latest,
        reason: `${vendor} spend hit ${formatUSD(latest)} in ${latestMonth} — ${(latest / avg).toFixed(1)}× its trailing average.`,
      });
    }
  }

  // 3. Outliers: a single transaction > mean + 3*stdev within its category.
  const byCat = new Map<string, Transaction[]>();
  for (const t of ds.transactions) {
    (byCat.get(t.category) ?? byCat.set(t.category, []).get(t.category)!).push(t);
  }
  for (const list of byCat.values()) {
    if (list.length < 4) continue;
    const amts = list.map(t => t.amountCents);
    const mean = amts.reduce((a, b) => a + b, 0) / amts.length;
    const variance = amts.reduce((a, b) => a + (b - mean) ** 2, 0) / amts.length;
    const std = Math.sqrt(variance);
    for (const t of list) {
      if (!claimed.has(t.id) && t.amountCents > mean + 3 * std) {
        claimed.add(t.id);
        anomalies.push({
          kind: "outlier", severity: "warning", vendor: t.vendor, date: t.date,
          amountCents: t.amountCents,
          reason: `${formatUSD(t.amountCents)} to ${t.vendor} is far above typical ${t.category} spend.`,
        });
      }
    }
  }

  const rank = (s: Anomaly["severity"]) => (s === "critical" ? 0 : 1);
  return anomalies.sort((a, b) => rank(a.severity) - rank(b.severity) || b.date.localeCompare(a.date));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/anomalies.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/types.ts lib/finance/anomalies.ts lib/finance/anomalies.test.ts
git commit -m "feat: payment anomaly detection engine"
```

---

## Task 10: Metrics aggregator

**Files:**
- Create: `lib/finance/metrics.ts`
- Test: `lib/finance/metrics.test.ts`

**Interfaces:**
- Consumes: every `compute*`/`detect*` function above + `dataset`.
- Produces:
  - `interface Metrics { runway: RunwayResult; burn: BurnResult; concentration: ConcentrationResult; forecast: ForecastResult; anomalies: Anomaly[] }`
  - `computeMetrics(ds: Dataset): Metrics`

- [ ] **Step 1: Write the failing test**

`lib/finance/metrics.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "./metrics";

test("aggregates all metrics for the real dataset", () => {
  const m = computeMetrics(generateDataset());
  expect(m.runway.months).toBeGreaterThan(4);
  expect(m.runway.months).toBeLessThan(11);
  expect(m.burn.netBurnCents).toBeGreaterThan(0);
  expect(m.concentration.vendors[0].vendor).toBe("Amazon Web Services");
  expect(m.forecast.projection).toHaveLength(6);
  expect(m.anomalies.length).toBeGreaterThanOrEqual(2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/finance/metrics.test.ts`
Expected: FAIL — cannot find module `./metrics`.

- [ ] **Step 3: Write the implementation**

`lib/finance/metrics.ts`:

```ts
import type { Dataset } from "../data/types";
import type {
  Anomaly, BurnResult, ConcentrationResult, ForecastResult, RunwayResult,
} from "./types";
import { computeRunway } from "./runway";
import { computeBurn } from "./burn";
import { computeConcentration } from "./concentration";
import { computeForecast } from "./forecast";
import { detectAnomalies } from "./anomalies";

export interface Metrics {
  runway: RunwayResult;
  burn: BurnResult;
  concentration: ConcentrationResult;
  forecast: ForecastResult;
  anomalies: Anomaly[];
}

export function computeMetrics(ds: Dataset): Metrics {
  return {
    runway: computeRunway(ds),
    burn: computeBurn(ds),
    concentration: computeConcentration(ds),
    forecast: computeForecast(ds),
    anomalies: detectAnomalies(ds),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/finance/metrics.test.ts`
Expected: 1 passed. If `runway.months` is outside 4–11, tune the generator constants in Task 3 (payroll/cloud) until both this and Task 3's cash range hold.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/metrics.ts lib/finance/metrics.test.ts
git commit -m "feat: metrics aggregator"
```

---

## Task 11: Analyst insight engine

**Files:**
- Create: `lib/analyst/types.ts`, `lib/analyst/insights.ts`
- Test: `lib/analyst/insights.test.ts`

**Interfaces:**
- Consumes: `Metrics`, `formatUSD`.
- Produces:
  - `interface Insight { id: string; severity: "critical" | "warning" | "info"; module: "runway" | "burn" | "vendor" | "revenue" | "anomaly"; headline: string; detail: string }`
  - `buildInsights(m: Metrics): Insight[]` — ranked critical → warning → info. Must always include a runway insight that cites months + net burn, a burn insight citing MoM %, a concentration insight when the top vendor is flagged, a revenue insight citing growth %, and one insight per critical anomaly.

- [ ] **Step 1: Write the failing test**

`lib/analyst/insights.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "../finance/metrics";
import { buildInsights } from "./insights";

const insights = buildInsights(computeMetrics(generateDataset()));

test("produces ranked insights, critical first", () => {
  expect(insights.length).toBeGreaterThanOrEqual(4);
  const sevRank = { critical: 0, warning: 1, info: 2 } as const;
  for (let i = 1; i < insights.length; i++) {
    expect(sevRank[insights[i].severity]).toBeGreaterThanOrEqual(sevRank[insights[i - 1].severity]);
  }
});

test("explains the runway story with numbers", () => {
  const runway = insights.find(i => i.module === "runway");
  expect(runway).toBeDefined();
  expect(runway!.detail).toMatch(/month/i);
});

test("flags the AWS vendor concentration", () => {
  const vendor = insights.find(i => i.module === "vendor");
  expect(vendor).toBeDefined();
  expect(vendor!.detail).toMatch(/Amazon Web Services/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/analyst/insights.test.ts`
Expected: FAIL — cannot find module `./insights`.

- [ ] **Step 3: Write the implementation**

`lib/analyst/types.ts`:

```ts
export interface Insight {
  id: string;
  severity: "critical" | "warning" | "info";
  module: "runway" | "burn" | "vendor" | "revenue" | "anomaly";
  headline: string;
  detail: string;
}
```

`lib/analyst/insights.ts`:

```ts
import type { Metrics } from "../finance/metrics";
import { formatUSD } from "../finance/money";
import type { Insight } from "./types";

export function buildInsights(m: Metrics): Insight[] {
  const out: Insight[] = [];

  // Runway
  const months = m.runway.months;
  const runwaySev = months < 9 ? "critical" : months < 15 ? "warning" : "info";
  out.push({
    id: "runway", severity: runwaySev, module: "runway",
    headline: `${months.toFixed(1)} months of runway remaining`,
    detail: `At the current net burn of ${formatUSD(m.runway.netBurnCents)}/mo against ${formatUSD(m.runway.cashCents)} cash, the balance reaches zero around ${m.runway.zeroCashDate}.`,
  });

  // Burn
  const pct = Math.round(m.burn.momChangePct * 100);
  const topCat = m.burn.byCategory[0];
  if (Math.abs(pct) >= 5) {
    out.push({
      id: "burn", severity: pct >= 25 ? "critical" : "warning", module: "burn",
      headline: `Net burn ${pct >= 0 ? "rose" : "fell"} ${Math.abs(pct)}% month-over-month`,
      detail: `Gross burn is ${formatUSD(m.burn.grossBurnCents)}, led by ${topCat.category} at ${formatUSD(topCat.amountCents)}. ${pct >= 0 ? "Rising burn is what compressed runway." : "Lower burn is extending runway."}`,
    });
  }

  // Vendor concentration
  const top = m.concentration.vendors[0];
  if (top?.flagged) {
    out.push({
      id: "vendor", severity: "warning", module: "vendor",
      headline: `${top.vendor} is ${Math.round(top.share * 100)}% of vendor spend`,
      detail: `Spend is ${m.concentration.label.toLowerCase()} (HHI ${m.concentration.hhi.toFixed(2)}). ${top.vendor} is a single point of failure — a price change or outage hits hard.`,
    });
  }

  // Revenue
  const g = Math.round(m.forecast.avgGrowthPct * 1000) / 10;
  out.push({
    id: "revenue", severity: g < 4 ? "warning" : "info", module: "revenue",
    headline: `MRR growing ${g}% per month`,
    detail: `From ${formatUSD(m.forecast.lastMrrCents)} today, the trend projects ${formatUSD(m.forecast.projection[m.forecast.projection.length - 1].mrrCents)} in 6 months. ${g < 4 ? "Growth has stalled — revenue won't outrun burn at this pace." : "Growth is healthy."}`,
  });

  // Anomalies (one insight per critical anomaly)
  for (const a of m.anomalies.filter(a => a.severity === "critical")) {
    out.push({
      id: `anomaly-${a.vendor}-${a.date}`, severity: "critical", module: "anomaly",
      headline: `Payment anomaly: ${a.vendor}`,
      detail: a.reason,
    });
  }

  const rank = { critical: 0, warning: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/analyst/insights.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/analyst/types.ts lib/analyst/insights.ts lib/analyst/insights.test.ts
git commit -m "feat: analyst insight engine"
```

---

## Task 12: Analyst preset Q&A

**Files:**
- Create: `lib/analyst/questions.ts`
- Test: `lib/analyst/questions.test.ts`

**Interfaces:**
- Consumes: `Metrics`, `Insight`, `buildInsights`, `formatUSD`.
- Produces:
  - `interface QA { question: string; answer: string }`
  - `presetQuestions(m: Metrics): QA[]` — at least: "Why did runway drop?", "What's our biggest risk?", "Are we going to hit our revenue targets?" — each answered with numbers from `m`.

- [ ] **Step 1: Write the failing test**

`lib/analyst/questions.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "../finance/metrics";
import { presetQuestions } from "./questions";

const qa = presetQuestions(computeMetrics(generateDataset()));

test("returns answered preset questions", () => {
  expect(qa.length).toBeGreaterThanOrEqual(3);
  for (const item of qa) {
    expect(item.question.length).toBeGreaterThan(0);
    expect(item.answer.length).toBeGreaterThan(20);
  }
});

test("the runway question cites burn", () => {
  const q = qa.find(x => /runway/i.test(x.question));
  expect(q).toBeDefined();
  expect(q!.answer).toMatch(/burn/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/analyst/questions.test.ts`
Expected: FAIL — cannot find module `./questions`.

- [ ] **Step 3: Write the implementation**

`lib/analyst/questions.ts`:

```ts
import type { Metrics } from "../finance/metrics";
import { formatUSD } from "../finance/money";

export interface QA { question: string; answer: string }

export function presetQuestions(m: Metrics): QA[] {
  const pct = Math.round(m.burn.momChangePct * 100);
  const top = m.concentration.vendors[0];
  const g = Math.round(m.forecast.avgGrowthPct * 1000) / 10;
  const lastProj = m.forecast.projection[m.forecast.projection.length - 1];

  return [
    {
      question: "Why did runway drop?",
      answer: `Runway is ${m.runway.months.toFixed(1)} months because net burn ${pct >= 0 ? "rose" : "fell"} ${Math.abs(pct)}% to ${formatUSD(m.runway.netBurnCents)}/mo. The biggest driver is ${m.burn.byCategory[0].category} (${formatUSD(m.burn.byCategory[0].amountCents)}), with the AWS spike adding fuel.`,
    },
    {
      question: "What's our biggest risk?",
      answer: `Two stand out: a ${m.concentration.label.toLowerCase()} vendor base where ${top.vendor} is ${Math.round(top.share * 100)}% of spend, and ${m.anomalies.length} flagged payment anomalies including a duplicate charge. Either could quietly drain cash.`,
    },
    {
      question: "Are we going to hit our revenue targets?",
      answer: `MRR is growing ${g}% per month and projects to ${formatUSD(lastProj.mrrCents)} in 6 months (range ${formatUSD(lastProj.lowCents)}–${formatUSD(lastProj.highCents)}). ${g < 4 ? "That pace won't outrun burn — growth needs to re-accelerate." : "On this trajectory revenue meaningfully offsets burn."}`,
    },
  ];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/analyst/questions.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add lib/analyst/questions.ts lib/analyst/questions.test.ts
git commit -m "feat: analyst preset Q&A"
```

---

## Task 13: Theme, fonts, and ambient background

**Files:**
- Modify: `app/globals.css`, `app/layout.tsx`
- Create: `components/ui/Panel.tsx`

**Interfaces:**
- Produces: `Panel` — `function Panel(props: { title: string; accent?: "cyan"|"emerald"|"amber"|"rose"; className?: string; children: React.ReactNode }): JSX.Element`.

- [ ] **Step 1: Replace `app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root { --font-mono: "JetBrains Mono", ui-monospace, monospace; }

html, body { background: #05070d; color: #e5e7eb; }

body {
  background:
    radial-gradient(1200px 600px at 15% -10%, rgba(34,211,238,0.10), transparent 60%),
    radial-gradient(1000px 500px at 110% 10%, rgba(52,211,153,0.08), transparent 55%),
    #05070d;
  background-attachment: fixed;
}

/* faint grid */
body::before {
  content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(148,163,184,0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148,163,184,0.05) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(circle at 50% 0%, black, transparent 80%);
}

.glass {
  background: linear-gradient(180deg, rgba(20,27,43,0.72), rgba(12,17,28,0.72));
  border: 1px solid rgba(148,163,184,0.12);
  border-radius: 18px;
  backdrop-filter: blur(10px);
  box-shadow: 0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 50px -28px rgba(0,0,0,0.8);
}

.tnum { font-variant-numeric: tabular-nums; }

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}
```

- [ ] **Step 2: Load the mono font in `app/layout.tsx`**

```tsx
import "./globals.css";
import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";

const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Northwind AI — Command Center",
  description: "FinOps command center",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mono.variable}>
      <body className="font-mono antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 3: Write the `Panel` component**

`components/ui/Panel.tsx`:

```tsx
const accents: Record<string, string> = {
  cyan: "text-accent-cyan", emerald: "text-accent-emerald",
  amber: "text-accent-amber", rose: "text-accent-rose",
};

export function Panel({
  title, accent = "cyan", className = "", children,
}: {
  title: string;
  accent?: "cyan" | "emerald" | "amber" | "rose";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`glass relative z-10 p-5 ${className}`}>
      <header className="mb-4 flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${accents[accent]} bg-current shadow-[0_0_12px_currentColor]`} />
        <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">{title}</h2>
      </header>
      {children}
    </section>
  );
}
```

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: build succeeds (the page still renders the Task 1 placeholder).

- [ ] **Step 5: Commit**

```bash
git add app/globals.css app/layout.tsx components/ui/Panel.tsx
git commit -m "feat: command-center theme, fonts, ambient background, Panel"
```

---

## Task 14: CountUp + Sparkline UI primitives

**Files:**
- Create: `components/ui/CountUp.tsx`, `components/ui/Sparkline.tsx`

**Interfaces:**
- Produces:
  - `CountUp` — `function CountUp(props: { value: number; format: (n: number) => string; durationMs?: number }): JSX.Element` — animates 0→value, respects reduced motion.
  - `Sparkline` — `function Sparkline(props: { data: number[]; stroke?: string; className?: string }): JSX.Element`.

- [ ] **Step 1: Write `CountUp`**

`components/ui/CountUp.tsx`:

```tsx
"use client";
import { useEffect, useRef, useState } from "react";

export function CountUp({
  value, format, durationMs = 1100,
}: { value: number; format: (n: number) => string; durationMs?: number }) {
  const [display, setDisplay] = useState(0);
  const raf = useRef<number>();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setDisplay(value); return; }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [value, durationMs]);

  return <span className="tnum">{format(display)}</span>;
}
```

- [ ] **Step 2: Write `Sparkline`**

`components/ui/Sparkline.tsx`:

```tsx
export function Sparkline({
  data, stroke = "#22d3ee", className = "",
}: { data: number[]; stroke?: string; className?: string }) {
  if (data.length < 2) return null;
  const w = 120, h = 32, min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / span) * h;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="2"
        strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
```

- [ ] **Step 3: Verify build**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add components/ui/CountUp.tsx components/ui/Sparkline.tsx
git commit -m "feat: CountUp and Sparkline primitives"
```

---

## Task 15: KPI bar

**Files:**
- Create: `components/KpiBar.tsx`

**Interfaces:**
- Consumes: `Metrics`, `dataset`, `CountUp`, `Sparkline`, `formatUSD`.
- Produces: `function KpiBar(props: { metrics: Metrics; cashSeries: number[]; mrrSeries: number[] }): JSX.Element`.

- [ ] **Step 1: Write the component**

`components/KpiBar.tsx`:

```tsx
"use client";
import { motion } from "framer-motion";
import type { Metrics } from "@/lib/finance/metrics";
import { formatUSD } from "@/lib/finance/money";
import { CountUp } from "./ui/CountUp";
import { Sparkline } from "./ui/Sparkline";

function Card({
  label, valueNode, sub, spark, stroke, delay,
}: {
  label: string; valueNode: React.ReactNode; sub: string;
  spark: number[]; stroke: string; delay: number;
}) {
  return (
    <motion.div
      className="glass relative z-10 flex flex-col gap-2 p-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
    >
      <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">{label}</span>
      <span className="text-3xl font-semibold text-slate-50">{valueNode}</span>
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{sub}</span>
        <Sparkline data={spark} stroke={stroke} className="h-8 w-24" />
      </div>
    </motion.div>
  );
}

export function KpiBar({
  metrics, cashSeries, mrrSeries,
}: { metrics: Metrics; cashSeries: number[]; mrrSeries: number[] }) {
  const months = metrics.runway.months;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card label="Cash on hand" stroke="#22d3ee" delay={0.05} spark={cashSeries}
        valueNode={<CountUp value={metrics.runway.cashCents} format={(n) => formatUSD(n, { compact: true })} />}
        sub="vs $6.0M raised" />
      <Card label="Runway" stroke={months < 9 ? "#fb7185" : "#34d399"} delay={0.12} spark={cashSeries}
        valueNode={<><CountUp value={months} format={(n) => n.toFixed(1)} /> mo</>}
        sub={`zero-cash ${metrics.runway.zeroCashDate ?? "—"}`} />
      <Card label="Net burn / mo" stroke="#fbbf24" delay={0.19} spark={mrrSeries}
        valueNode={<CountUp value={metrics.runway.netBurnCents} format={(n) => formatUSD(n, { compact: true })} />}
        sub={`${metrics.burn.momChangePct >= 0 ? "+" : ""}${Math.round(metrics.burn.momChangePct * 100)}% MoM`} />
      <Card label="MRR" stroke="#34d399" delay={0.26} spark={mrrSeries}
        valueNode={<CountUp value={metrics.forecast.lastMrrCents} format={(n) => formatUSD(n, { compact: true })} />}
        sub={`+${(metrics.forecast.avgGrowthPct * 100).toFixed(1)}% / mo`} />
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add components/KpiBar.tsx
git commit -m "feat: KPI bar with animated stat cards"
```

---

## Task 16: Analyst feed (hero)

**Files:**
- Create: `components/AnalystFeed.tsx`

**Interfaces:**
- Consumes: `Insight`, `QA`.
- Produces: `function AnalystFeed(props: { insights: Insight[]; qa: QA[] }): JSX.Element`.

- [ ] **Step 1: Write the component**

`components/AnalystFeed.tsx`:

```tsx
"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Insight } from "@/lib/analyst/types";
import type { QA } from "@/lib/analyst/questions";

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
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add components/AnalystFeed.tsx
git commit -m "feat: AI analyst hero feed with preset Q&A"
```

---

## Task 17: Runway, Burn, Vendor, Forecast, Anomaly panels

**Files:**
- Create: `components/panels/RunwayPanel.tsx`, `components/panels/BurnPanel.tsx`, `components/panels/VendorPanel.tsx`, `components/panels/ForecastPanel.tsx`, `components/panels/AnomaliesPanel.tsx`

**Interfaces:**
- Consumes: `Metrics`, `dataset`, `Panel`, `formatUSD`, Recharts.
- Produces: one default-exported component per file, each taking the props shown below.

- [ ] **Step 1: Write `RunwayPanel.tsx`**

`components/panels/RunwayPanel.tsx`:

```tsx
"use client";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { MonthPoint } from "@/lib/data/types";
import type { RunwayResult } from "@/lib/finance/types";

export default function RunwayPanel({ months, runway }: { months: MonthPoint[]; runway: RunwayResult }) {
  const data = months.map((m) => ({ month: m.month.slice(2), cash: m.cashCents / 100 }));
  return (
    <Panel title="Cash Runway" accent={runway.months < 9 ? "rose" : "cyan"}>
      <div className="mb-3 flex items-end gap-6">
        <div>
          <div className="text-4xl font-semibold text-slate-50 tnum">{runway.months.toFixed(1)}<span className="ml-1 text-base text-slate-400">months</span></div>
          <div className="text-xs text-slate-400">zero-cash {runway.zeroCashDate}</div>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} interval={2} />
          <YAxis hide />
          <Tooltip
            contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
            formatter={(v: number) => [formatUSD(v * 100, { compact: true }), "Cash"]}
          />
          <ReferenceLine y={0} stroke="#fb7185" strokeDasharray="4 4" />
          <Area type="monotone" dataKey="cash" stroke="#22d3ee" strokeWidth={2} fill="url(#cashFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </Panel>
  );
}
```

- [ ] **Step 2: Write `BurnPanel.tsx`**

`components/panels/BurnPanel.tsx`:

```tsx
"use client";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { BurnResult } from "@/lib/finance/types";

const COLORS = ["#22d3ee", "#34d399", "#fbbf24", "#a78bfa", "#fb7185", "#60a5fa", "#f472b6"];

export default function BurnPanel({ burn }: { burn: BurnResult }) {
  const total = burn.byCategory.reduce((s, c) => s + c.amountCents, 0) || 1;
  return (
    <Panel title="Burn Rate" accent="amber">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="text-3xl font-semibold text-slate-50 tnum">{formatUSD(burn.netBurnCents, { compact: true })}</div>
          <div className="text-xs text-slate-400">net burn / mo · gross {formatUSD(burn.grossBurnCents, { compact: true })}</div>
        </div>
        <div className={`text-sm font-semibold ${burn.momChangePct >= 0 ? "text-accent-rose" : "text-accent-emerald"}`}>
          {burn.momChangePct >= 0 ? "▲" : "▼"} {Math.abs(Math.round(burn.momChangePct * 100))}% MoM
        </div>
      </div>
      <div className="space-y-2">
        {burn.byCategory.map((c, i) => (
          <div key={c.category}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="capitalize text-slate-300">{c.category}</span>
              <span className="text-slate-400 tnum">{formatUSD(c.amountCents, { compact: true })}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
              <div className="h-full rounded-full" style={{ width: `${(c.amountCents / total) * 100}%`, background: COLORS[i % COLORS.length] }} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
```

- [ ] **Step 3: Write `VendorPanel.tsx`**

`components/panels/VendorPanel.tsx`:

```tsx
"use client";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { ConcentrationResult } from "@/lib/finance/types";

export default function VendorPanel({ concentration }: { concentration: ConcentrationResult }) {
  const labelColor = concentration.label === "Concentrated" ? "text-accent-rose"
    : concentration.label === "Moderate" ? "text-accent-amber" : "text-accent-emerald";
  return (
    <Panel title="Vendor Concentration Risk" accent="rose">
      <div className="mb-4 flex items-baseline gap-3">
        <span className={`text-2xl font-semibold ${labelColor}`}>{concentration.label}</span>
        <span className="text-xs text-slate-400 tnum">HHI {concentration.hhi.toFixed(2)}</span>
      </div>
      <div className="space-y-2.5">
        {concentration.vendors.slice(0, 6).map((v) => (
          <div key={v.vendor} className="flex items-center gap-3">
            <span className="w-40 truncate text-xs text-slate-300">{v.vendor}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
              <div className={`h-full rounded-full ${v.flagged ? "bg-accent-rose" : "bg-accent-cyan"}`} style={{ width: `${Math.max(4, v.share * 100)}%` }} />
            </div>
            <span className={`w-12 text-right text-xs tnum ${v.flagged ? "text-accent-rose" : "text-slate-400"}`}>{Math.round(v.share * 100)}%</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
```

- [ ] **Step 4: Write `ForecastPanel.tsx`**

`components/panels/ForecastPanel.tsx`:

```tsx
"use client";
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { MonthPoint } from "@/lib/data/types";
import type { ForecastResult } from "@/lib/finance/types";

export default function ForecastPanel({ months, forecast }: { months: MonthPoint[]; forecast: ForecastResult }) {
  const history = months.slice(-6).map((m) => ({ month: m.month.slice(2), mrr: m.mrrCents / 100 }));
  const future = forecast.projection.map((p) => ({
    month: p.month.slice(2), proj: p.mrrCents / 100, band: [p.lowCents / 100, p.highCents / 100] as [number, number],
  }));
  const data = [...history, ...future];
  return (
    <Panel title="Revenue Forecast" accent="emerald">
      <div className="mb-3">
        <div className="text-3xl font-semibold text-slate-50 tnum">{formatUSD(forecast.lastMrrCents, { compact: true })}</div>
        <div className="text-xs text-slate-400">MRR · +{(forecast.avgGrowthPct * 100).toFixed(1)}%/mo · 6-mo proj {formatUSD(forecast.projection[5].mrrCents, { compact: true })}</div>
      </div>
      <ResponsiveContainer width="100%" height={150}>
        <ComposedChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} />
          <YAxis hide />
          <Tooltip contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
            formatter={(v: number) => formatUSD(v * 100, { compact: true })} />
          <Area dataKey="band" stroke="none" fill="#34d399" fillOpacity={0.12} />
          <Line type="monotone" dataKey="mrr" stroke="#34d399" strokeWidth={2.5} dot={false} />
          <Line type="monotone" dataKey="proj" stroke="#34d399" strokeWidth={2} strokeDasharray="5 4" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Panel>
  );
}
```

- [ ] **Step 5: Write `AnomaliesPanel.tsx`**

`components/panels/AnomaliesPanel.tsx`:

```tsx
"use client";
import { Panel } from "../ui/Panel";
import { formatUSD } from "@/lib/finance/money";
import type { Anomaly } from "@/lib/finance/types";

const dot: Record<Anomaly["severity"], string> = {
  critical: "bg-accent-rose shadow-[0_0_10px_#fb7185]",
  warning: "bg-accent-amber shadow-[0_0_10px_#fbbf24]",
};

export default function AnomaliesPanel({ anomalies }: { anomalies: Anomaly[] }) {
  return (
    <Panel title="Payment Anomalies" accent="amber">
      <div className="space-y-3">
        {anomalies.length === 0 && <p className="text-sm text-slate-400">No anomalies detected.</p>}
        {anomalies.map((a, i) => (
          <div key={`${a.vendor}-${a.date}-${i}`} className="flex gap-3 rounded-lg bg-white/[0.02] p-3">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[a.severity]}`} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-100">{a.vendor}</span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">{a.kind}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">{a.reason}</p>
            </div>
            <span className="ml-auto shrink-0 text-sm text-slate-300 tnum">{formatUSD(a.amountCents, { compact: true })}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
```

- [ ] **Step 6: Verify build**

Run: `npm run build`
Expected: build succeeds with no type errors.

- [ ] **Step 7: Commit**

```bash
git add components/panels
git commit -m "feat: runway, burn, vendor, forecast, anomaly panels"
```

---

## Task 18: Compose the command center page

**Files:**
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `dataset`, `computeMetrics`, `buildInsights`, `presetQuestions`, all components.
- Produces: the assembled page (a server component passing computed data into client components).

- [ ] **Step 1: Write the page**

`app/page.tsx`:

```tsx
import { dataset } from "@/lib/data/dataset";
import { computeMetrics } from "@/lib/finance/metrics";
import { buildInsights } from "@/lib/analyst/insights";
import { presetQuestions } from "@/lib/analyst/questions";
import { KpiBar } from "@/components/KpiBar";
import { AnalystFeed } from "@/components/AnalystFeed";
import RunwayPanel from "@/components/panels/RunwayPanel";
import BurnPanel from "@/components/panels/BurnPanel";
import VendorPanel from "@/components/panels/VendorPanel";
import ForecastPanel from "@/components/panels/ForecastPanel";
import AnomaliesPanel from "@/components/panels/AnomaliesPanel";

export default function Page() {
  const metrics = computeMetrics(dataset);
  const insights = buildInsights(metrics);
  const qa = presetQuestions(metrics);
  const cashSeries = dataset.months.map((m) => m.cashCents);
  const mrrSeries = dataset.months.map((m) => m.mrrCents);

  return (
    <main className="relative mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <header className="relative z-10 mb-7 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">Northwind AI</h1>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">FinOps Command Center</p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <div>as of {dataset.asOf}</div>
          <div className="text-accent-emerald">● live</div>
        </div>
      </header>

      <div className="space-y-5">
        <KpiBar metrics={metrics} cashSeries={cashSeries} mrrSeries={mrrSeries} />
        <AnalystFeed insights={insights} qa={qa} />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <RunwayPanel months={dataset.months} runway={metrics.runway} />
          <ForecastPanel months={dataset.months} forecast={metrics.forecast} />
          <BurnPanel burn={metrics.burn} />
          <VendorPanel concentration={metrics.concentration} />
          <AnomaliesPanel anomalies={metrics.anomalies} />
        </div>
      </div>

      <footer className="relative z-10 mt-10 text-center text-[11px] text-slate-600">
        Synthetic data · deterministic analyst · built as a portfolio demo
      </footer>
    </main>
  );
}
```

- [ ] **Step 2: Full verification**

Run: `npx vitest run`
Expected: all suites pass.

Run: `npm run build`
Expected: build succeeds.

Run: `npm run dev`, open `http://localhost:3000`, and confirm: KPI cards count up; analyst feed lists ranked insights with the runway/AWS story; clicking a preset question expands an answer; all five panels render charts/bars with real numbers. Stop the dev server when done.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "feat: compose FinOps command center page"
```

---

## Task 19: README + final polish pass

**Files:**
- Create: `README.md`

**Interfaces:**
- Produces: project documentation.

- [ ] **Step 1: Write `README.md`**

```markdown
# Northwind AI — FinOps Command Center

A finance operating system for a fictional Series A startup. Shows cash runway,
burn rate, vendor concentration risk, revenue forecasts, and payment anomalies,
with a deterministic AI analyst that explains what changed and why.

Portfolio demo — synthetic but realistic data, no API keys required.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # finance + analyst engine tests
```

## How it works

- `lib/data` — deterministic synthetic dataset (seeded, reproducible).
- `lib/finance` — pure, unit-tested engine: runway, burn, HHI concentration, forecast, anomalies.
- `lib/analyst` — rule-based narrative engine that ranks insights and answers preset questions.
- `app` + `components` — dark, animated command-center UI.
```

- [ ] **Step 2: Reduced-motion check**

Run `npm run dev`, enable "Reduce motion" in OS settings (or DevTools rendering emulation), reload, and confirm numbers render at final value with no animation and the page is fully usable.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README"
```

---

## Self-Review Notes

- **Spec coverage:** Cash runway (T5), burn rate (T6), vendor concentration/HHI (T7), revenue forecast (T8), payment anomalies (T9), AI analyst insights + Q&A (T11, T12), legendary animated UI (T13–T18), deterministic no-key data + story invariants (T3), zero-config + tests (T1, T10). All spec sections map to tasks.
- **Money:** all engine math in integer cents; formatting only at UI edge via `formatUSD`. Consistent across tasks.
- **Type consistency:** `RunwayResult`, `BurnResult`, `ConcentrationResult`, `ForecastResult`, `Anomaly`, `Metrics`, `Insight`, `QA` are defined once and consumed with matching shapes downstream.
- **Determinism:** generator is seeded; Task 3 + Task 10 assert the story numbers; if ranges fail, the tuning instruction points back to generator constants rather than weakening assertions.
