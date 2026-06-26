# Hover Context for KPIs and Reports — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a glass hover popover with a plain-English definition plus a few supporting figures when the user hovers a KPI card or a report panel header.

**Architecture:** A reusable pure-CSS `HoverCard` wrapper (Tailwind `group` + `group-hover`/`group-focus-within`, `pointer-events-none`) renders the popover. A typed, unit-tested `lib/analyst/glossary.ts` derives `{ tip, stats }` from the already-computed `Metrics`. KPI cards wrap each card; panels wrap their header via a new optional prop on the shared `Panel`.

**Tech Stack:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS. No new dependencies.

## Global Constraints

These apply to EVERY task. This environment has known issues (see project memory `finops-test-runner`):

- **Do NOT run `vitest` or `next build`** — both hang on worker handshake in this env.
- **Run unit tests via the Node TS shim only** (set up in Task 1). Test command:
  `node --no-warnings --experimental-strip-types --import <SCRATCH>/register.mjs <SCRATCH>/run.mjs <testfiles…>`
  where `<SCRATCH>` = `/private/tmp/claude-501/-Users-chandanagowda/a4ab05c0-4dbd-4da4-a70e-46cdc0300b72/scratchpad`.
- **Type-check with `npx tsc --noEmit`** (not `next build`).
- **Bash calls that spawn Node** (the test runner, tsc) must pass `dangerouslyDisableSandbox: true`.
- **Commits:** if `git commit` hangs on GPG, fall back to `git -c commit.gpgsign=false commit --no-verify`.
- **Currency** is formatted with `formatUSD(cents, { compact: true })` from `lib/finance/money.ts`.
- **Capital raised** is the constant `RAISED_CENTS = 6_000_000_00` (matches the card's "vs $6.0M raised"); no new dataset field.
- All shell commands use absolute paths under `/Users/chandanagowda/Desktop/finops`.
- Work happens on branch `feat/hover-context` (already created).

---

### Task 1: Test harness shim

Recreate the Node TS test shim in THIS session's scratchpad (the runner files hardcode absolute paths, so they must be regenerated here). Deliverable: the existing test suite runs green through the shim, proving the harness works before we add new tests.

**Files:**
- Create: `<SCRATCH>/vitest-shim.mjs`
- Create: `<SCRATCH>/hooks.mjs`
- Create: `<SCRATCH>/register.mjs`
- Create: `<SCRATCH>/run.mjs`

(`<SCRATCH>` = `/private/tmp/claude-501/-Users-chandanagowda/a4ab05c0-4dbd-4da4-a70e-46cdc0300b72/scratchpad`)

**Interfaces:**
- Produces: a test runner invoked as
  `node --no-warnings --experimental-strip-types --import <SCRATCH>/register.mjs <SCRATCH>/run.mjs <abs-test-file.ts …>`
  Test files import `{ test, expect }` from the bare specifier `"vitest"`, which the loader maps to the shim. Extensionless relative imports (`./x`) resolve to `.ts`.

- [ ] **Step 1: Write `<SCRATCH>/vitest-shim.mjs`**

```js
// Minimal stand-in for the `vitest` module so real .test.ts files run under plain Node.
export const registry = [];

export function test(name, fn) { registry.push({ name, fn }); }
export const it = test;
export function describe(_name, fn) { fn(); }
export function beforeAll() {}
export function afterAll() {}
export function beforeEach() {}
export function afterEach() {}

function fmt(v) {
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "bigint") return `${v}n`;
  try { return JSON.stringify(v); } catch { return String(v); }
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) { if (!deepEqual(a[k], b[k])) return false; }
  return true;
}

export function expect(received) {
  const build = (negate) => {
    const check = (pass, msg) => {
      if (pass === !negate) return;
      throw new Error((negate ? "NOT " : "") + msg);
    };
    return {
      toBe(expected) { check(Object.is(received, expected), `expected ${fmt(received)} to be ${fmt(expected)}`); },
      toEqual(expected) { check(deepEqual(received, expected), `expected ${fmt(received)} to equal ${fmt(expected)}`); },
      toStrictEqual(expected) { check(deepEqual(received, expected), `expected ${fmt(received)} to strictly equal ${fmt(expected)}`); },
      toHaveLength(n) { check(received != null && received.length === n, `expected length ${received?.length} to be ${n}`); },
      toBeGreaterThan(n) { check(received > n, `expected ${fmt(received)} > ${fmt(n)}`); },
      toBeGreaterThanOrEqual(n) { check(received >= n, `expected ${fmt(received)} >= ${fmt(n)}`); },
      toBeLessThan(n) { check(received < n, `expected ${fmt(received)} < ${fmt(n)}`); },
      toBeLessThanOrEqual(n) { check(received <= n, `expected ${fmt(received)} <= ${fmt(n)}`); },
      toBeCloseTo(expected, numDigits = 2) {
        const pass = Math.abs(received - expected) < Math.pow(10, -numDigits) / 2;
        check(pass, `expected ${fmt(received)} to be close to ${fmt(expected)} (±${Math.pow(10, -numDigits) / 2})`);
      },
      toBeDefined() { check(received !== undefined, `expected value to be defined`); },
      toBeUndefined() { check(received === undefined, `expected ${fmt(received)} to be undefined`); },
      toBeNull() { check(received === null, `expected ${fmt(received)} to be null`); },
      toBeTruthy() { check(!!received, `expected ${fmt(received)} to be truthy`); },
      toBeFalsy() { check(!received, `expected ${fmt(received)} to be falsy`); },
      toContain(item) { check(received != null && received.includes(item), `expected ${fmt(received)} to contain ${fmt(item)}`); },
      toMatch(re) {
        const rx = re instanceof RegExp ? re : new RegExp(re);
        check(typeof received === "string" && rx.test(received), `expected ${fmt(received)} to match ${rx}`);
      },
    };
  };
  const matchers = build(false);
  matchers.not = build(true);
  return matchers;
}
```

- [ ] **Step 2: Write `<SCRATCH>/hooks.mjs`**

Replace `<SCRATCH>` in the SHIM path below with the literal absolute scratchpad path.

```js
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const SHIM = pathToFileURL("<SCRATCH>/vitest-shim.mjs").href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "vitest") {
    return { url: SHIM, shortCircuit: true };
  }
  if (specifier.startsWith(".") && !/\.(ts|tsx|js|mjs|cjs|json)$/i.test(specifier)) {
    const candidate = new URL(specifier + ".ts", context.parentURL);
    if (existsSync(fileURLToPath(candidate))) {
      return { url: candidate.href, shortCircuit: true };
    }
  }
  return nextResolve(specifier, context);
}
```

Note: this hook resolves `./x` → `./x.ts`. The `@/` path alias is NOT handled, so the glossary's source and test files in Task 2 use relative imports (`../finance/money`), not `@/`.

- [ ] **Step 3: Write `<SCRATCH>/register.mjs`**

```js
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register(pathToFileURL("<SCRATCH>/hooks.mjs").href);
```

- [ ] **Step 4: Write `<SCRATCH>/run.mjs`**

```js
import { pathToFileURL } from "node:url";

const files = process.argv.slice(2);
let passed = 0, failed = 0;
const failures = [];

for (const file of files) {
  const { registry } = await import("<SCRATCH>/vitest-shim.mjs");
  registry.length = 0;
  const rel = file.replace(process.cwd() + "/", "");
  try {
    await import(pathToFileURL(file).href);
  } catch (e) {
    failed++;
    failures.push(`${rel} (import failed): ${e.message}`);
    console.log(`✗ ${rel} — import error: ${e.message}`);
    continue;
  }
  const snapshot = [...registry];
  for (const t of snapshot) {
    try { await t.fn(); passed++; }
    catch (e) { failed++; failures.push(`${rel} › ${t.name}: ${e.message}`); }
  }
  console.log(`${failures.some(f => f.startsWith(rel)) ? "✗" : "✓"} ${rel} (${snapshot.length} tests)`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log("  - " + f);
}
process.exit(failed ? 1 : 0);
```

- [ ] **Step 5: Verify the harness runs the existing suite green**

Run (with `dangerouslyDisableSandbox: true`):

```bash
cd /Users/chandanagowda/Desktop/finops && node --no-warnings --experimental-strip-types \
  --import <SCRATCH>/register.mjs <SCRATCH>/run.mjs \
  lib/analyst/insights.test.ts lib/finance/burn.test.ts
```

Expected: ends with `N passed, 0 failed` (no failures listed).

- [ ] **Step 6: No commit** — the shim lives in scratchpad, outside the repo. Nothing to commit for this task.

---

### Task 2: Glossary content helper (TDD)

Pure functions mapping `Metrics` → `{ tip, stats }` for each KPI and panel. This is the testable core.

**Files:**
- Create: `lib/analyst/glossary.ts`
- Test: `lib/analyst/glossary.test.ts`

**Interfaces:**
- Consumes: `Metrics` from `lib/finance/metrics.ts`; `formatUSD` from `lib/finance/money.ts`.
- Produces:
  ```ts
  export interface Stat { label: string; value: string }
  export interface Context { tip: string; stats: Stat[] }
  export const RAISED_CENTS = 600000000; // 6_000_000_00
  export function cashContext(m: Metrics, raisedCents?: number): Context
  export function runwayContext(m: Metrics): Context
  export function netBurnContext(m: Metrics): Context
  export function mrrContext(m: Metrics): Context
  export function runwayPanelContext(m: Metrics): Context
  export function forecastPanelContext(m: Metrics): Context
  export function burnPanelContext(m: Metrics): Context
  export function vendorPanelContext(m: Metrics): Context
  export function anomaliesPanelContext(m: Metrics): Context
  ```

- [ ] **Step 1: Write the failing test** — `lib/analyst/glossary.test.ts`

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "../finance/metrics";
import type { Metrics } from "../finance/metrics";
import {
  RAISED_CENTS, cashContext, runwayContext, netBurnContext, mrrContext,
  runwayPanelContext, forecastPanelContext, burnPanelContext,
  vendorPanelContext, anomaliesPanelContext,
} from "./glossary";

const m = computeMetrics(generateDataset());

const everyContext = [
  cashContext(m), runwayContext(m), netBurnContext(m), mrrContext(m),
  runwayPanelContext(m), forecastPanelContext(m), burnPanelContext(m),
  vendorPanelContext(m), anomaliesPanelContext(m),
];

test("every context has a non-empty tip and at least one stat", () => {
  for (const c of everyContext) {
    expect(c.tip.length).toBeGreaterThan(0);
    expect(c.stats.length).toBeGreaterThanOrEqual(1);
    for (const s of c.stats) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.value.length).toBeGreaterThan(0);
    }
  }
});

test("cash context computes percent of raise remaining", () => {
  const synthetic = { runway: { cashCents: 300000000 } } as Metrics;
  const c = cashContext(synthetic, RAISED_CENTS);
  expect(c.tip).toMatch(/raised/i);
  expect(c.stats.find(s => s.label === "Of raise left")!.value).toBe("50%");
  expect(c.stats.find(s => s.label === "Raised")!.value).toBe("$6.0M");
});

test("runway context handles a non-burning (Infinity) runway", () => {
  const synthetic = {
    runway: { months: Infinity, netBurnCents: 0, zeroCashDate: null, cashCents: 100 },
  } as Metrics;
  const c = runwayContext(synthetic);
  expect(c.tip).toMatch(/not currently burning/i);
  expect(c.stats.find(s => s.label === "Zero-cash")!.value).toBe("—");
});

test("anomalies context counts total and critical", () => {
  const synthetic = {
    anomalies: [
      { severity: "critical" }, { severity: "warning" }, { severity: "critical" },
    ],
  } as Metrics;
  const c = anomaliesPanelContext(synthetic);
  expect(c.stats.find(s => s.label === "Flagged")!.value).toBe("3");
  expect(c.stats.find(s => s.label === "Critical")!.value).toBe("2");
});

test("vendor context surfaces HHI label and top-vendor share", () => {
  const c = vendorPanelContext(m);
  expect(c.stats.some(s => s.label === "Concentration")).toBe(true);
  expect(c.stats.find(s => s.label === "Top vendor")!.value).toMatch(/%$/);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run (with `dangerouslyDisableSandbox: true`):

```bash
cd /Users/chandanagowda/Desktop/finops && node --no-warnings --experimental-strip-types \
  --import <SCRATCH>/register.mjs <SCRATCH>/run.mjs lib/analyst/glossary.test.ts
```

Expected: FAIL — import error (`./glossary` cannot be resolved / does not exist).

- [ ] **Step 3: Write the implementation** — `lib/analyst/glossary.ts`

```ts
import type { Metrics } from "../finance/metrics";
import { formatUSD } from "../finance/money";

export interface Stat { label: string; value: string }
export interface Context { tip: string; stats: Stat[] }

export const RAISED_CENTS = 600000000; // $6.0M, matches the "vs $6.0M raised" card copy

const usd = (cents: number) => formatUSD(cents, { compact: true });
const signedPct = (n: number) => `${n >= 0 ? "+" : ""}${Math.round(n * 100)}%`;
const growthPct = (n: number) => `${(n * 100).toFixed(1)}%`;

export function cashContext(m: Metrics, raisedCents = RAISED_CENTS): Context {
  const remaining = Math.round((m.runway.cashCents / raisedCents) * 100);
  return {
    tip: "Cash currently on hand, against total capital raised.",
    stats: [
      { label: "Raised", value: usd(raisedCents) },
      { label: "Of raise left", value: `${remaining}%` },
    ],
  };
}

export function runwayContext(m: Metrics): Context {
  const r = m.runway;
  const burning = Number.isFinite(r.months);
  return {
    tip: burning
      ? "Months of cash left = cash ÷ average net burn."
      : "Not currently burning cash — runway is effectively unlimited.",
    stats: [
      { label: "Net burn / mo", value: usd(r.netBurnCents) },
      { label: "Zero-cash", value: r.zeroCashDate ?? "—" },
    ],
  };
}

export function netBurnContext(m: Metrics): Context {
  return {
    tip: "Net burn = gross spend − revenue, per month.",
    stats: [
      { label: "Gross burn", value: usd(m.burn.grossBurnCents) },
      { label: "MoM change", value: signedPct(m.burn.momChangePct) },
    ],
  };
}

export function mrrContext(m: Metrics): Context {
  return {
    tip: "Monthly recurring revenue, latest month.",
    stats: [
      { label: "Avg growth / mo", value: growthPct(m.forecast.avgGrowthPct) },
    ],
  };
}

export function runwayPanelContext(m: Metrics): Context {
  const r = m.runway;
  return {
    tip: "Projected cash balance carried forward until it reaches zero.",
    stats: [
      { label: "Cash", value: usd(r.cashCents) },
      { label: "Net burn / mo", value: usd(r.netBurnCents) },
      { label: "Zero-cash", value: r.zeroCashDate ?? "—" },
    ],
  };
}

export function forecastPanelContext(m: Metrics): Context {
  const f = m.forecast;
  return {
    tip: "MRR projected forward with a low/high confidence band.",
    stats: [
      { label: "Latest MRR", value: usd(f.lastMrrCents) },
      { label: "Avg growth / mo", value: growthPct(f.avgGrowthPct) },
      { label: "Horizon", value: `${f.projection.length} mo` },
    ],
  };
}

export function burnPanelContext(m: Metrics): Context {
  const b = m.burn;
  return {
    tip: "Monthly spend broken down by category (net vs gross).",
    stats: [
      { label: "Gross burn", value: usd(b.grossBurnCents) },
      { label: "Net burn", value: usd(b.netBurnCents) },
      { label: "MoM change", value: signedPct(b.momChangePct) },
    ],
  };
}

export function vendorPanelContext(m: Metrics): Context {
  const c = m.concentration;
  const top = c.vendors[0];
  return {
    tip: "Spend concentration across vendors (HHI over the window).",
    stats: [
      { label: "HHI", value: c.hhi.toFixed(2) },
      { label: "Concentration", value: c.label },
      { label: "Top vendor", value: top ? `${Math.round(top.share * 100)}%` : "—" },
    ],
  };
}

export function anomaliesPanelContext(m: Metrics): Context {
  const total = m.anomalies.length;
  const critical = m.anomalies.filter((a) => a.severity === "critical").length;
  return {
    tip: "Transactions flagged as duplicates, spikes, or outliers.",
    stats: [
      { label: "Flagged", value: String(total) },
      { label: "Critical", value: String(critical) },
    ],
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd /Users/chandanagowda/Desktop/finops && node --no-warnings --experimental-strip-types \
  --import <SCRATCH>/register.mjs <SCRATCH>/run.mjs lib/analyst/glossary.test.ts
```

Expected: `5 passed, 0 failed`.

- [ ] **Step 5: Type-check**

```bash
cd /Users/chandanagowda/Desktop/finops && npx tsc --noEmit
```

Expected: no output (exit 0).

- [ ] **Step 6: Commit**

```bash
cd /Users/chandanagowda/Desktop/finops && git add lib/analyst/glossary.ts lib/analyst/glossary.test.ts && \
  git commit -m "feat: add glossary context helper for KPIs and panels

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

(If the commit hangs: re-run with `git -c commit.gpgsign=false commit --no-verify -m "…"`.)

---

### Task 3: HoverCard popover component

Reusable pure-CSS hover/focus popover. No DOM unit test (no DOM test runner in this env); verified by `tsc` here and visually in Task 6.

**Files:**
- Create: `components/ui/HoverCard.tsx`

**Interfaces:**
- Consumes: `Stat` shape `{ label: string; value: string }` (structurally identical to glossary's `Stat`).
- Produces:
  ```tsx
  export function HoverCard(props: {
    tip: string;
    stats?: { label: string; value: string }[];
    children: React.ReactNode;
    className?: string;   // forwarded to the wrapping element
  }): JSX.Element
  ```
  Wrapper is a `<div className="group relative ...">`; popover sits above (`bottom-full`), hidden until `group-hover`/`group-focus-within`, `pointer-events-none`.

- [ ] **Step 1: Write the component** — `components/ui/HoverCard.tsx`

```tsx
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
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/chandanagowda/Desktop/finops && npx tsc --noEmit
```

Expected: no output (exit 0).

- [ ] **Step 3: Commit**

```bash
cd /Users/chandanagowda/Desktop/finops && git add components/ui/HoverCard.tsx && \
  git commit -m "feat: add HoverCard popover component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Wire HoverCard into the KPI cards

Wrap each of the four KPI cards in a `HoverCard` carrying its glossary context.

**Files:**
- Modify: `components/KpiBar.tsx`

**Interfaces:**
- Consumes: `HoverCard` (Task 3); `cashContext`, `runwayContext`, `netBurnContext`, `mrrContext` (Task 2).
- Produces: no new exports; `KpiBar` signature unchanged.

- [ ] **Step 1: Add imports** at the top of `components/KpiBar.tsx`, after the existing imports (currently lines 2–6):

```tsx
import { HoverCard } from "./ui/HoverCard";
import {
  cashContext, runwayContext, netBurnContext, mrrContext,
} from "@/lib/analyst/glossary";
```

- [ ] **Step 2: Wrap each card.** Replace the grid body in `KpiBar` (the four `<Card .../>` elements, currently lines 36–49) with each card wrapped in a `HoverCard`. The `HoverCard` takes the grid cell's place; pass `tip`/`stats` from the matching context. Full replacement:

```tsx
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <HoverCard {...cashContext(metrics)}>
        <Card label="Cash on hand" stroke="#22d3ee" delay={0.05} spark={cashSeries}
          valueNode={<CountUp value={metrics.runway.cashCents} format={(n) => formatUSD(n, { compact: true })} />}
          sub="vs $6.0M raised" />
      </HoverCard>
      <HoverCard {...runwayContext(metrics)}>
        <Card label="Runway" stroke={months < 9 ? "#fb7185" : "#34d399"} delay={0.12} spark={cashSeries}
          valueNode={<><CountUp value={months} format={(n) => n.toFixed(1)} /> mo</>}
          sub={`zero-cash ${metrics.runway.zeroCashDate ?? "—"}`} />
      </HoverCard>
      <HoverCard {...netBurnContext(metrics)}>
        <Card label="Net burn / mo" stroke="#fbbf24" delay={0.19} spark={mrrSeries}
          valueNode={<CountUp value={metrics.runway.netBurnCents} format={(n) => formatUSD(n, { compact: true })} />}
          sub={`${metrics.burn.momChangePct >= 0 ? "+" : ""}${Math.round(metrics.burn.momChangePct * 100)}% MoM`} />
      </HoverCard>
      <HoverCard {...mrrContext(metrics)}>
        <Card label="MRR" stroke="#34d399" delay={0.26} spark={mrrSeries}
          valueNode={<CountUp value={metrics.forecast.lastMrrCents} format={(n) => formatUSD(n, { compact: true })} />}
          sub={`+${(metrics.forecast.avgGrowthPct * 100).toFixed(1)}% / mo`} />
      </HoverCard>
    </div>
  );
```

Note: `HoverCard`'s wrapper is the grid child now (the `Card`'s own `motion.div` no longer sits directly in the grid). The `Card` keeps its `glass` styling and fills the `HoverCard` wrapper, which is block-level and full-width within the grid cell — visually unchanged.

- [ ] **Step 2b: Spread-prop note.** `HoverCard {...cashContext(metrics)}` spreads `{ tip, stats }` only. Confirm `Context` exposes exactly those two keys (it does, per Task 2) so no stray props leak onto the `<div>`.

- [ ] **Step 3: Type-check**

```bash
cd /Users/chandanagowda/Desktop/finops && npx tsc --noEmit
```

Expected: no output (exit 0).

- [ ] **Step 4: Commit**

```bash
cd /Users/chandanagowda/Desktop/finops && git add components/KpiBar.tsx && \
  git commit -m "feat: show hover context on KPI cards

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Wire HoverCard into the panel headers

Add an optional `tip`/`stats` prop to the shared `Panel`; when present, wrap the header title in `HoverCard`. Each of the five panels passes its glossary context. Triggering on the header (not the body) keeps the recharts in-chart tooltips conflict-free.

**Files:**
- Modify: `components/ui/Panel.tsx`
- Modify: `components/panels/RunwayPanel.tsx`
- Modify: `components/panels/ForecastPanel.tsx`
- Modify: `components/panels/BurnPanel.tsx`
- Modify: `components/panels/VendorPanel.tsx`
- Modify: `components/panels/AnomaliesPanel.tsx`

**Interfaces:**
- Consumes: `HoverCard`, `Stat` (Task 3); panel context functions (Task 2).
- Produces: `Panel` gains optional props `tip?: string` and `stats?: Stat[]`; existing call sites without them are unaffected.

- [ ] **Step 1: Update `Panel.tsx`.** Replace the whole file with:

```tsx
import { HoverCard, type Stat } from "./HoverCard";

const accents: Record<string, string> = {
  cyan: "text-accent-cyan", emerald: "text-accent-emerald",
  amber: "text-accent-amber", rose: "text-accent-rose",
};

export function Panel({
  title, accent = "cyan", className = "", tip, stats, children,
}: {
  title: string;
  accent?: "cyan" | "emerald" | "amber" | "rose";
  className?: string;
  tip?: string;
  stats?: Stat[];
  children: React.ReactNode;
}) {
  const heading = (
    <header className="mb-4 flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${accents[accent]} bg-current shadow-[0_0_12px_currentColor]`} />
      <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">{title}</h2>
    </header>
  );
  return (
    <section className={`glass relative z-10 p-5 ${className}`}>
      {tip ? (
        <HoverCard tip={tip} stats={stats} className="inline-block">{heading}</HoverCard>
      ) : heading}
      {children}
    </section>
  );
}
```

Note: `HoverCard` is wrapped with `inline-block` so the hover target hugs the title rather than spanning the full panel width. The `mb-4` stays on the inner `<header>`.

- [ ] **Step 2: `RunwayPanel.tsx`** — add the import and pass context to `Panel`.

Add after the existing imports:
```tsx
import { runwayPanelContext } from "@/lib/analyst/glossary";
```
Build the metrics object the helper needs. `RunwayPanel` only receives `runway`, but `runwayPanelContext` reads only `m.runway`, so pass a minimal object. Change the opening tag:
```tsx
    <Panel title="Cash Runway" accent={runway.months < 9 ? "rose" : "cyan"}
      {...runwayPanelContext({ runway } as never)}>
```

- [ ] **Step 3: `ForecastPanel.tsx`** (prop is `forecast`). Add:
```tsx
import { forecastPanelContext } from "@/lib/analyst/glossary";
```
Change the opening tag (currently `<Panel title="Revenue Forecast" accent="emerald">`):
```tsx
    <Panel title="Revenue Forecast" accent="emerald" {...forecastPanelContext({ forecast } as never)}>
```
`forecastPanelContext` reads only `m.forecast`.

- [ ] **Step 4: `BurnPanel.tsx`** — add:
```tsx
import { burnPanelContext } from "@/lib/analyst/glossary";
```
Change the opening tag (currently `<Panel title="Burn Rate" accent="amber">`):
```tsx
    <Panel title="Burn Rate" accent="amber" {...burnPanelContext({ burn } as never)}>
```
`burnPanelContext` reads only `m.burn`.

- [ ] **Step 5: `VendorPanel.tsx`** (prop is `concentration`). Add:
```tsx
import { vendorPanelContext } from "@/lib/analyst/glossary";
```
Change the opening tag (currently `<Panel title="Vendor Concentration Risk" accent="rose">`):
```tsx
    <Panel title="Vendor Concentration Risk" accent="rose" {...vendorPanelContext({ concentration } as never)}>
```
`vendorPanelContext` reads only `m.concentration`.

- [ ] **Step 6: `AnomaliesPanel.tsx`** (prop is `anomalies`). Add:
```tsx
import { anomaliesPanelContext } from "@/lib/analyst/glossary";
```
Change the opening tag (currently `<Panel title="Payment Anomalies" accent="amber">`):
```tsx
    <Panel title="Payment Anomalies" accent="amber" {...anomaliesPanelContext({ anomalies } as never)}>
```
`anomaliesPanelContext` reads only `m.anomalies`.

- [ ] **Step 7: Type-check**

```bash
cd /Users/chandanagowda/Desktop/finops && npx tsc --noEmit
```

Expected: no output (exit 0). If a panel's context spread complains about the `as never` cast, instead build the partial object typed as `Pick<Metrics, "burn">` etc. and remove the cast.

- [ ] **Step 8: Commit**

```bash
cd /Users/chandanagowda/Desktop/finops && git add components/ui/Panel.tsx components/panels/*.tsx && \
  git commit -m "feat: show hover context on report panel headers

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Full verification

Confirm types, unit tests, and visual hover behavior end-to-end.

**Files:** none (verification only).

- [ ] **Step 1: Full type-check**

```bash
cd /Users/chandanagowda/Desktop/finops && npx tsc --noEmit
```

Expected: no output (exit 0).

- [ ] **Step 2: Run the full unit suite via the shim**

```bash
cd /Users/chandanagowda/Desktop/finops && node --no-warnings --experimental-strip-types \
  --import <SCRATCH>/register.mjs <SCRATCH>/run.mjs \
  $(find lib -name "*.test.ts")
```

Expected: ends with `N passed, 0 failed` (includes the 5 new glossary tests).

- [ ] **Step 3: Visual check (off-box / `npm run dev`).** Per project memory, `next build` hangs locally; do the visual check with `npm run dev` (started in the background) or on the deployed preview. Confirm:
  - Hovering each of the 4 KPI cards shows a popover with a definition + stat grid.
  - Hovering each of the 5 panel headers shows a popover.
  - The Runway and Forecast charts' own tooltips still work and are not blocked by the header popover.
  - Top-row KPI popovers are not clipped. If they are, change `bottom-full mb-2` → `top-full mt-2` on the popover in `HoverCard.tsx` for downward opening, then re-verify.

- [ ] **Step 4: No commit** unless Step 3 required the `top-full` tweak, in which case commit `components/ui/HoverCard.tsx`.

---

## Notes for the implementer

- Replace every `<SCRATCH>` literally with `/private/tmp/claude-501/-Users-chandanagowda/a4ab05c0-4dbd-4da4-a70e-46cdc0300b72/scratchpad`.
- The glossary source/test use **relative** imports (`../finance/money`) so the Node shim's `.ts` resolver works; the React components use the `@/` alias as the rest of the app does.
- `Stat` is declared in both `glossary.ts` and `HoverCard.tsx` with the same shape `{ label: string; value: string }`. They are structurally compatible, so passing glossary stats into `HoverCard` type-checks without a shared import. (Optional cleanup: import `Stat` from one place — not required.)
