# FinOps Command Center v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single static dashboard into a five-page interactive command center (Overview, Transactions, Vendors, Forecast & Scenarios, Anomalies) with a shared app shell, drill-through everywhere, and a scenario engine — all zero-backend.

**Architecture:** The existing pure pipeline (`lib/data → lib/finance → lib/analyst → app/components`) is unchanged and only extended: new pure modules (`lib/scenario`, `lib/finance/vendorSeries`, `lib/finance/filters`, `lib/finance/anomalyContext`, `lib/analyst/scenarioVerdict`) feed new client components under a persistent sidebar shell. Scenario and vendor selection live in the URL; anomaly review status lives in localStorage.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript strict, Tailwind CSS, Recharts, Framer Motion, Vitest-style tests run via a committed Node shim. **No new runtime dependencies.**

## Global Constraints

- All money math in **integer cents**; format dollars only at the UI edge with `formatUSD` from `lib/finance/money.ts`.
- `lib/` modules: pure functions, no React, no I/O, no `Date.now()`, **relative imports only** (no `@/` inside `lib/`), erasable-TS-only syntax (no enums/namespaces — code must run under `node --experimental-strip-types`).
- Engine public API may be **extended, never changed** — all existing tests keep passing.
- **This machine's toolchain hangs — never run:** `npx vitest`, `npm test`, `npm run build`, `next build`, `npm run dev`. Instead: type-check with `npx tsc --noEmit`; run tests with the Node shim (Task 1): `node --no-warnings --experimental-strip-types --import ./test/shim/register.mjs test/shim/run.mjs [files…]`. Bash calls that spawn node need `dangerouslyDisableSandbox: true`. Visual verification happens on the Vercel deploy after push.
- Commit with `git -c commit.gpgsign=false commit --no-verify` (GPG pinentry hangs otherwise). Always use absolute paths under `/Users/chandanagowda/Desktop/finops`.
- Work on branch `feat/command-center-v2`; merge to `main` only in the final task.
- Tests import `{ expect, test } from "vitest"` and use only these matchers (the shim implements exactly these): `toBe, toEqual, toBeCloseTo, toBeGreaterThan, toBeGreaterThanOrEqual, toBeLessThan, toBeLessThanOrEqual, toHaveLength, toBeDefined, toBeNull, toBeTruthy, toMatch, toContain`, plus `.not.`.
- UI copy/theme: dark glass theme, existing accent palette (`accent-cyan #22d3ee`, `accent-emerald #34d399`, `accent-amber #fbbf24`, `accent-rose #fb7185`), `tnum` class for numerals, company name "Northwind AI".

---

### Task 1: Branch + committed Node test runner

The vitest binary hangs on this machine (worker-pool handshake). Commit a tiny Node-based runner so every later task has a working TDD cycle. It shims the `vitest` module (test/expect), maps the bare `vitest` specifier via a loader hook, resolves extensionless relative imports to `.ts`, and runs every `lib/**/*.test.ts`.

**Files:**
- Create: `test/shim/vitest.mjs`
- Create: `test/shim/hooks.mjs`
- Create: `test/shim/register.mjs`
- Create: `test/shim/run.mjs`
- Modify: `package.json` (add `test:node` script)

**Interfaces:**
- Produces: `npm run test:node` and `node --no-warnings --experimental-strip-types --import ./test/shim/register.mjs test/shim/run.mjs [files…]` — exit 0 on green, prints `N/M passed`. Every later task's test steps use this runner.

- [ ] **Step 1: Create branch**

```bash
cd /Users/chandanagowda/Desktop/finops && git checkout -b feat/command-center-v2
```

- [ ] **Step 2: Write the test registry + expect shim**

Create `test/shim/vitest.mjs`:

```js
// Minimal vitest-compatible shim: enough for this repo's tests, nothing more.
const registry = [];

export function test(name, fn) { registry.push({ name, fn }); }
export const it = test;
export function describe(_name, fn) { fn(); }

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => deepEqual(a[k], b[k]));
}

const show = (v) => (typeof v === "number" || typeof v === "bigint" ? String(v) : JSON.stringify(v));

function matchers(actual, negate) {
  const check = (pass, msg) => {
    if (pass === negate) throw new Error(`expect ${negate ? "NOT " : ""}${msg}`);
  };
  return {
    toBe: (e) => check(Object.is(actual, e), `toBe: got ${show(actual)}, want ${show(e)}`),
    toEqual: (e) => check(deepEqual(actual, e), `toEqual: got ${show(actual)}, want ${show(e)}`),
    toBeCloseTo: (e, digits = 2) =>
      check(Math.abs(actual - e) < 10 ** -digits / 2, `toBeCloseTo(${digits}): got ${actual}, want ${e}`),
    toBeGreaterThan: (e) => check(actual > e, `toBeGreaterThan: ${actual} > ${e}`),
    toBeGreaterThanOrEqual: (e) => check(actual >= e, `toBeGreaterThanOrEqual: ${actual} >= ${e}`),
    toBeLessThan: (e) => check(actual < e, `toBeLessThan: ${actual} < ${e}`),
    toBeLessThanOrEqual: (e) => check(actual <= e, `toBeLessThanOrEqual: ${actual} <= ${e}`),
    toHaveLength: (n) => check(actual != null && actual.length === n, `toHaveLength: got ${actual?.length}, want ${n}`),
    toBeDefined: () => check(actual !== undefined, "toBeDefined"),
    toBeNull: () => check(actual === null, `toBeNull: got ${show(actual)}`),
    toBeTruthy: () => check(!!actual, `toBeTruthy: got ${show(actual)}`),
    toMatch: (m) =>
      check(typeof actual === "string" && (m instanceof RegExp ? m.test(actual) : actual.includes(m)),
        `toMatch: ${show(actual)} vs ${m}`),
    toContain: (e) =>
      check(Array.isArray(actual) ? actual.some((x) => deepEqual(x, e)) : String(actual).includes(e),
        `toContain: ${show(e)}`),
  };
}

export function expect(actual) {
  return { ...matchers(actual, false), not: matchers(actual, true) };
}

export async function __run() {
  let passed = 0;
  const failures = [];
  for (const t of registry) {
    try { await t.fn(); passed++; }
    catch (err) { failures.push({ name: t.name, err }); }
  }
  return { passed, failures, total: registry.length };
}
```

- [ ] **Step 3: Write the loader hooks + register entry**

Create `test/shim/hooks.mjs`:

```js
const VITEST_URL = new URL("./vitest.mjs", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "vitest") return { url: VITEST_URL, shortCircuit: true };
  // lib/ code uses extensionless relative imports ("./rng"); map them to .ts
  if (/^\.\.?\//.test(specifier) && !/\.[cm]?[jt]sx?$|\.json$/.test(specifier)) {
    try { return await nextResolve(`${specifier}.ts`, context); } catch { /* fall through */ }
  }
  return nextResolve(specifier, context);
}
```

Create `test/shim/register.mjs`:

```js
import { register } from "node:module";
register("./hooks.mjs", import.meta.url);
```

- [ ] **Step 4: Write the runner**

Create `test/shim/run.mjs`:

```js
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { __run } from "./vitest.mjs";

async function collect(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) await collect(p, out);
    else if (e.name.endsWith(".test.ts")) out.push(p);
  }
  return out;
}

const args = process.argv.slice(2);
const files = args.length ? args : await collect("lib");
for (const f of files) await import(pathToFileURL(f).href);

const { passed, failures, total } = await __run();
for (const f of failures) console.error(`FAIL ${f.name}\n  ${f.err.message}`);
console.log(`${passed}/${total} passed`);
process.exit(failures.length ? 1 : 0);
```

- [ ] **Step 5: Add npm script**

In `package.json` scripts, after `"test": "vitest run"` add:

```json
"test:node": "node --no-warnings --experimental-strip-types --import ./test/shim/register.mjs test/shim/run.mjs"
```

- [ ] **Step 6: Run the full existing suite**

Run (with `dangerouslyDisableSandbox: true`):
```bash
cd /Users/chandanagowda/Desktop/finops && npm run test:node
```
Expected: `38/38 passed` (or the actual current count — all green, exit 0). If any matcher is missing, extend `matchers` in `vitest.mjs`, do not edit tests.

- [ ] **Step 7: Commit**

```bash
git add test/shim package.json
git -c commit.gpgsign=false commit --no-verify -m "test: committed Node runner shim (vitest hangs on this machine)"
```

---

### Task 2: Anomaly ids + related transactions

Anomalies need stable ids (for localStorage review state) and a way to show the underlying transactions.

**Files:**
- Modify: `lib/finance/types.ts` (add `id` to `Anomaly`)
- Modify: `lib/finance/anomalies.ts` (set `id` at each push site)
- Create: `lib/finance/anomalyContext.ts`
- Test: `lib/finance/anomalyContext.test.ts`

**Interfaces:**
- Produces: `Anomaly.id: string` (format `${kind}|${vendor}|${date}|${amountCents}`), and `relatedTransactions(ds: Dataset, a: Anomaly): Transaction[]` — for duplicates: all txs with same vendor+amount+month; for spikes: all txs of that vendor in that month; for outliers: the exact tx (vendor+date+amount). Sorted by date ascending.

- [ ] **Step 1: Write the failing test**

Create `lib/finance/anomalyContext.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { detectAnomalies } from "./anomalies";
import { relatedTransactions } from "./anomalyContext";

const ds = generateDataset();
const anomalies = detectAnomalies(ds);

test("every anomaly has a stable, unique id", () => {
  for (const a of anomalies) {
    expect(a.id).toMatch(/^(duplicate|spike|outlier)\|/);
  }
  expect(new Set(anomalies.map((a) => a.id)).size).toBe(anomalies.length);
});

test("duplicate anomaly relates to exactly the two Salesforce charges", () => {
  const dup = anomalies.find((a) => a.kind === "duplicate");
  expect(dup).toBeDefined();
  const related = relatedTransactions(ds, dup!);
  expect(related).toHaveLength(2);
  for (const t of related) expect(t.vendor).toBe("Salesforce");
});

test("spike anomaly relates to that vendor's transactions in the spike month", () => {
  const spike = anomalies.find((a) => a.kind === "spike");
  expect(spike).toBeDefined();
  const related = relatedTransactions(ds, spike!);
  expect(related.length).toBeGreaterThanOrEqual(1);
  const month = spike!.date.slice(0, 7);
  for (const t of related) {
    expect(t.vendor).toBe(spike!.vendor);
    expect(t.date.slice(0, 7)).toBe(month);
  }
});

test("outlier lookup matches the exact transaction", () => {
  const legal = ds.transactions.find((t) => t.category === "legal")!;
  const related = relatedTransactions(ds, {
    id: `outlier|${legal.vendor}|${legal.date}|${legal.amountCents}`,
    kind: "outlier", severity: "warning", vendor: legal.vendor,
    date: legal.date, amountCents: legal.amountCents, reason: "",
  });
  expect(related).toHaveLength(1);
  expect(related[0].id).toBe(legal.id);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run (sandbox disabled): `npm run test:node -- lib/finance/anomalyContext.test.ts`
Expected: FAIL — `anomalyContext` module not found / `id` missing.

- [ ] **Step 3: Implement**

In `lib/finance/types.ts`, add `id` as the first field of `Anomaly`:

```ts
export interface Anomaly {
  id: string;          // `${kind}|${vendor}|${date}|${amountCents}` — stable across runs
  kind: AnomalyKind;
  severity: "critical" | "warning";
  vendor: string;
  date: string;
  amountCents: number;
  reason: string;
}
```

In `lib/finance/anomalies.ts`, add an id helper after the `month` const and set `id` at all three push sites:

```ts
const anomalyId = (kind: string, vendor: string, date: string, amountCents: number) =>
  `${kind}|${vendor}|${date}|${amountCents}`;
```

Duplicate push becomes:
```ts
      anomalies.push({
        id: anomalyId("duplicate", t.vendor, t.date, t.amountCents),
        kind: "duplicate", severity: "critical", vendor: t.vendor, date: t.date,
        amountCents: t.amountCents,
        reason: `Charged ${list.length}× for ${formatUSD(t.amountCents)} in ${month(t)} — likely a duplicate payment.`,
      });
```

Spike push becomes:
```ts
      anomalies.push({
        id: anomalyId("spike", vendor, `${latestMonth}-28`, latest),
        kind: "spike", severity: "warning", vendor, date: `${latestMonth}-28`,
        amountCents: latest,
        reason: `${vendor} spend hit ${formatUSD(latest)} in ${latestMonth} — ${(latest / avg).toFixed(1)}× its trailing average.`,
      });
```

Outlier push becomes:
```ts
        anomalies.push({
          id: anomalyId("outlier", t.vendor, t.date, t.amountCents),
          kind: "outlier", severity: "warning", vendor: t.vendor, date: t.date,
          amountCents: t.amountCents,
          reason: `${formatUSD(t.amountCents)} to ${t.vendor} is far above typical ${t.category} spend.`,
        });
```

Create `lib/finance/anomalyContext.ts`:

```ts
import type { Dataset, Transaction } from "../data/types";
import type { Anomaly } from "./types";

/** Transactions that explain an anomaly, sorted by date. */
export function relatedTransactions(ds: Dataset, a: Anomaly): Transaction[] {
  const m = a.date.slice(0, 7);
  return ds.transactions
    .filter((t) => {
      if (t.vendor !== a.vendor) return false;
      if (a.kind === "duplicate") return t.date.slice(0, 7) === m && t.amountCents === a.amountCents;
      if (a.kind === "spike") return t.date.slice(0, 7) === m;
      return t.date === a.date && t.amountCents === a.amountCents;
    })
    .sort((x, y) => x.date.localeCompare(y.date));
}
```

- [ ] **Step 4: Run new test, then the full suite**

Run: `npm run test:node -- lib/finance/anomalyContext.test.ts` → all pass.
Run: `npm run test:node` → everything green (existing anomaly tests must still pass; `id` is additive).
Run: `npx tsc --noEmit` → no errors.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/types.ts lib/finance/anomalies.ts lib/finance/anomalyContext.ts lib/finance/anomalyContext.test.ts
git -c commit.gpgsign=false commit --no-verify -m "feat: stable anomaly ids and related-transaction lookup"
```

---

### Task 3: Vendor series + summaries

**Files:**
- Create: `lib/finance/vendorSeries.ts`
- Test: `lib/finance/vendorSeries.test.ts`

**Interfaces:**
- Consumes: `Dataset` from `lib/data/types`.
- Produces:
  - `interface VendorMonth { month: string; amountCents: number }`
  - `vendorMonthlySeries(ds: Dataset, vendor: string): VendorMonth[]` — one entry per dataset month, zero-filled.
  - `interface VendorSummary { vendor: string; category: Category; totalCents: number; txCount: number; share: number }`
  - `vendorSummaries(ds: Dataset): VendorSummary[]` — all-time totals, sorted desc by `totalCents`; `share` = of grand total spend.

- [ ] **Step 1: Write the failing test**

Create `lib/finance/vendorSeries.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { vendorMonthlySeries, vendorSummaries } from "./vendorSeries";

const ds = generateDataset();

test("series covers every month, zero-filled for absent vendors", () => {
  const aws = vendorMonthlySeries(ds, "Amazon Web Services");
  expect(aws).toHaveLength(ds.months.length);
  expect(aws[0].month).toBe("2025-01");
  for (const p of aws) expect(p.amountCents).toBeGreaterThan(0);

  const legal = vendorMonthlySeries(ds, "Wilson Sonsini LLP");
  expect(legal.filter((p) => p.amountCents > 0)).toHaveLength(1);
});

test("AWS spike is visible in its series", () => {
  const aws = vendorMonthlySeries(ds, "Amazon Web Services");
  const last = aws[aws.length - 1].amountCents;
  const mid = aws[9].amountCents;
  expect(last).toBeGreaterThan(mid * 2);
});

test("summaries are ranked by total spend with shares summing to ~1", () => {
  const s = vendorSummaries(ds);
  for (let i = 1; i < s.length; i++) {
    expect(s[i - 1].totalCents).toBeGreaterThanOrEqual(s[i].totalCents);
  }
  const top2 = [s[0].vendor, s[1].vendor];
  expect(top2).toContain("Gusto Payroll");
  expect(top2).toContain("Amazon Web Services");
  const shareSum = s.reduce((a, v) => a + v.share, 0);
  expect(shareSum).toBeCloseTo(1, 6);
  const aws = s.find((v) => v.vendor === "Amazon Web Services")!;
  expect(aws.txCount).toBe(ds.months.length);
  expect(aws.category).toBe("cloud");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:node -- lib/finance/vendorSeries.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement**

Create `lib/finance/vendorSeries.ts`:

```ts
import type { Category, Dataset } from "../data/types";

export interface VendorMonth { month: string; amountCents: number }

export interface VendorSummary {
  vendor: string;
  category: Category;
  totalCents: number;
  txCount: number;
  share: number; // of all-time total spend
}

export function vendorMonthlySeries(ds: Dataset, vendor: string): VendorMonth[] {
  const byMonth = new Map<string, number>(ds.months.map((m) => [m.month, 0]));
  for (const t of ds.transactions) {
    if (t.vendor !== vendor) continue;
    const m = t.date.slice(0, 7);
    byMonth.set(m, (byMonth.get(m) ?? 0) + t.amountCents);
  }
  return ds.months.map((m) => ({ month: m.month, amountCents: byMonth.get(m.month) ?? 0 }));
}

export function vendorSummaries(ds: Dataset): VendorSummary[] {
  const map = new Map<string, { category: Category; totalCents: number; txCount: number }>();
  for (const t of ds.transactions) {
    const cur = map.get(t.vendor) ?? { category: t.category, totalCents: 0, txCount: 0 };
    cur.totalCents += t.amountCents;
    cur.txCount += 1;
    map.set(t.vendor, cur);
  }
  const grand = [...map.values()].reduce((s, v) => s + v.totalCents, 0) || 1;
  return [...map.entries()]
    .map(([vendor, v]) => ({ vendor, ...v, share: v.totalCents / grand }))
    .sort((a, b) => b.totalCents - a.totalCents);
}
```

- [ ] **Step 4: Run tests**

Run: `npm run test:node -- lib/finance/vendorSeries.test.ts` → PASS. Then `npm run test:node` → all green.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/vendorSeries.ts lib/finance/vendorSeries.test.ts
git -c commit.gpgsign=false commit --no-verify -m "feat: per-vendor monthly series and ranked summaries"
```

---

### Task 4: Transaction filters

**Files:**
- Create: `lib/finance/filters.ts`
- Test: `lib/finance/filters.test.ts`

**Interfaces:**
- Produces:
  - `interface TxFilter { query?: string; category?: Category | "all"; month?: string | "all"; sortKey?: "date" | "amount"; sortDir?: "asc" | "desc" }`
  - `filterTransactions(txs: Transaction[], f?: TxFilter): Transaction[]` — case-insensitive vendor substring search; default sort date desc; stable tie-break by id.
  - `transactionMonths(txs: Transaction[]): string[]` — distinct `YYYY-MM`, ascending.
  - `totalCents(txs: Transaction[]): number`

- [ ] **Step 1: Write the failing test**

Create `lib/finance/filters.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { filterTransactions, totalCents, transactionMonths } from "./filters";

const ds = generateDataset();

test("query matches vendor case-insensitively", () => {
  const rows = filterTransactions(ds.transactions, { query: "amazon" });
  expect(rows).toHaveLength(ds.months.length);
  for (const t of rows) expect(t.vendor).toBe("Amazon Web Services");
});

test("category and month filters compose", () => {
  const legal = filterTransactions(ds.transactions, { category: "legal" });
  expect(legal).toHaveLength(1);
  const sf = filterTransactions(ds.transactions, { query: "salesforce", month: "2026-05" });
  expect(sf).toHaveLength(2); // the duplicate charge
});

test("default sort is date desc; amount asc works", () => {
  const rows = filterTransactions(ds.transactions);
  expect(rows[0].date >= rows[rows.length - 1].date).toBeTruthy();
  const byAmount = filterTransactions(ds.transactions, { sortKey: "amount", sortDir: "asc" });
  for (let i = 1; i < byAmount.length; i++) {
    expect(byAmount[i].amountCents).toBeGreaterThanOrEqual(byAmount[i - 1].amountCents);
  }
});

test("no filter matches -> empty array, and helpers work", () => {
  expect(filterTransactions(ds.transactions, { query: "zzz-nonexistent" })).toHaveLength(0);
  const months = transactionMonths(ds.transactions);
  expect(months).toHaveLength(18);
  expect(months[0]).toBe("2025-01");
  expect(months[17]).toBe("2026-06");
  expect(totalCents([])).toBe(0);
  expect(totalCents(ds.transactions)).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:node -- lib/finance/filters.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement**

Create `lib/finance/filters.ts`:

```ts
import type { Category, Transaction } from "../data/types";

export interface TxFilter {
  query?: string;
  category?: Category | "all";
  month?: string | "all"; // YYYY-MM
  sortKey?: "date" | "amount";
  sortDir?: "asc" | "desc";
}

export function filterTransactions(txs: Transaction[], f: TxFilter = {}): Transaction[] {
  const q = (f.query ?? "").trim().toLowerCase();
  const out = txs.filter(
    (t) =>
      (!q || t.vendor.toLowerCase().includes(q)) &&
      (!f.category || f.category === "all" || t.category === f.category) &&
      (!f.month || f.month === "all" || t.date.startsWith(f.month)),
  );
  const dir = f.sortDir === "asc" ? 1 : -1;
  const key = f.sortKey ?? "date";
  out.sort((a, b) =>
    dir *
    (key === "date"
      ? a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
      : a.amountCents - b.amountCents || a.id.localeCompare(b.id)),
  );
  return out;
}

export function transactionMonths(txs: Transaction[]): string[] {
  return [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort();
}

export function totalCents(txs: Transaction[]): number {
  return txs.reduce((s, t) => s + t.amountCents, 0);
}
```

- [ ] **Step 4: Run tests**

Run: `npm run test:node -- lib/finance/filters.test.ts` → PASS. Then `npm run test:node` → all green.

- [ ] **Step 5: Commit**

```bash
git add lib/finance/filters.ts lib/finance/filters.test.ts
git -c commit.gpgsign=false commit --no-verify -m "feat: transaction search/filter/sort helpers"
```

---

### Task 5: Scenario engine

Forward-looking what-if: current cash is a fact; the levers adjust go-forward burn (by scaling the trailing 3-month window the runway math reads), MRR growth (via a new optional `computeForecast` param), and a one-time cash event applied to the latest month.

**Files:**
- Create: `lib/scenario/apply.ts`
- Create: `lib/scenario/params.ts`
- Modify: `lib/finance/forecast.ts` (add optional `growthDeltaPct` param — backward compatible)
- Test: `lib/scenario/apply.test.ts`, `lib/scenario/params.test.ts`

**Interfaces:**
- Produces (from `lib/scenario/apply.ts`):
  - `interface ScenarioParams { spendPct: number; growthDeltaPct: number; oneTimeCents: number }` — spendPct in whole percent (−30…30), growthDeltaPct in percentage points (−5…5), oneTimeCents positive = cash injection at the latest month.
  - `const BASELINE: ScenarioParams` (all zeros); `isBaseline(p: ScenarioParams): boolean`
  - `applyScenario(ds: Dataset, p: ScenarioParams): Dataset` — returns `ds` itself when baseline.
  - `interface ScenarioOutcome { runway: RunwayResult; forecast: ForecastResult }`
  - `computeScenarioOutcome(ds: Dataset, p: ScenarioParams): ScenarioOutcome`
- Produces (from `lib/scenario/params.ts`):
  - `decodeScenario(q: { get(k: string): string | null }): ScenarioParams` — keys `spend`, `growth`, `cash` (cash in whole dollars in the URL); clamps to limits; NaN/missing → 0.
  - `encodeScenario(p: ScenarioParams): string` — query string without `?`, only non-zero keys, `""` for baseline.
- Modifies: `computeForecast(ds: Dataset, horizon = 6, growthDeltaPct = 0)` — adds delta to the derived `avgGrowthPct` before projecting; reported `avgGrowthPct` includes the delta.

- [ ] **Step 1: Write the failing tests**

Create `lib/scenario/apply.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeForecast } from "../finance/forecast";
import { applyScenario, BASELINE, computeScenarioOutcome, isBaseline } from "./apply";

const ds = generateDataset();
const base = computeScenarioOutcome(ds, BASELINE);

test("baseline is the identity", () => {
  expect(isBaseline(BASELINE)).toBeTruthy();
  expect(applyScenario(ds, BASELINE)).toBe(ds);
  expect(base.runway.months).toBeCloseTo(
    computeScenarioOutcome(ds, { spendPct: 0, growthDeltaPct: 0, oneTimeCents: 0 }).runway.months, 6);
});

test("cutting spend lowers net burn and extends runway", () => {
  const cut = computeScenarioOutcome(ds, { spendPct: -10, growthDeltaPct: 0, oneTimeCents: 0 });
  expect(cut.runway.netBurnCents).toBeLessThan(base.runway.netBurnCents);
  expect(cut.runway.months).toBeGreaterThan(base.runway.months);
});

test("raising spend shrinks runway", () => {
  const up = computeScenarioOutcome(ds, { spendPct: 20, growthDeltaPct: 0, oneTimeCents: 0 });
  expect(up.runway.months).toBeLessThan(base.runway.months);
});

test("a deep cut makes the company cash-flow positive", () => {
  const deep = computeScenarioOutcome(ds, { spendPct: -30, growthDeltaPct: 0, oneTimeCents: 0 });
  expect(deep.runway.netBurnCents).toBeLessThanOrEqual(0);
  expect(Number.isFinite(deep.runway.months)).toBe(false);
  expect(deep.runway.zeroCashDate).toBeNull();
});

test("a cash injection extends runway without touching burn", () => {
  const raise = computeScenarioOutcome(ds, { spendPct: 0, growthDeltaPct: 0, oneTimeCents: 25_000_000 });
  expect(raise.runway.netBurnCents).toBe(base.runway.netBurnCents);
  expect(raise.runway.cashCents).toBe(base.runway.cashCents + 25_000_000);
  expect(raise.runway.months).toBeGreaterThan(base.runway.months);
});

test("growth delta shifts the forecast", () => {
  const plain = computeForecast(ds);
  const boosted = computeForecast(ds, 6, 0.02);
  expect(boosted.avgGrowthPct).toBeCloseTo(plain.avgGrowthPct + 0.02, 6);
  expect(boosted.projection[5].mrrCents).toBeGreaterThan(plain.projection[5].mrrCents);
  const outcome = computeScenarioOutcome(ds, { spendPct: 0, growthDeltaPct: 2, oneTimeCents: 0 });
  expect(outcome.forecast.avgGrowthPct).toBeCloseTo(plain.avgGrowthPct + 0.02, 6);
});

test("scenario does not mutate the input dataset", () => {
  const before = JSON.stringify(ds.months[ds.months.length - 1]);
  computeScenarioOutcome(ds, { spendPct: -10, growthDeltaPct: 1, oneTimeCents: 10_000_000 });
  expect(JSON.stringify(ds.months[ds.months.length - 1])).toBe(before);
});
```

Create `lib/scenario/params.test.ts`:

```ts
import { expect, test } from "vitest";
import { BASELINE } from "./apply";
import { decodeScenario, encodeScenario } from "./params";

test("baseline encodes to empty string", () => {
  expect(encodeScenario(BASELINE)).toBe("");
});

test("encode/decode round-trips", () => {
  const p = { spendPct: -10, growthDeltaPct: 1.5, oneTimeCents: 25_000_000 };
  expect(decodeScenario(new URLSearchParams(encodeScenario(p)))).toEqual(p);
});

test("decode clamps and survives garbage", () => {
  const q = new URLSearchParams("spend=-999&growth=abc&cash=99999999999");
  const p = decodeScenario(q);
  expect(p.spendPct).toBe(-30);
  expect(p.growthDeltaPct).toBe(0);
  expect(p.oneTimeCents).toBe(100_000_000);
});

test("missing params decode to baseline", () => {
  expect(decodeScenario(new URLSearchParams(""))).toEqual(BASELINE);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test:node -- lib/scenario/apply.test.ts lib/scenario/params.test.ts` → FAIL (modules not found).

- [ ] **Step 3: Extend computeForecast**

In `lib/finance/forecast.ts`, change the signature line and the `avgGrowthPct` computation:

```ts
export function computeForecast(ds: Dataset, horizon = 6, growthDeltaPct = 0): ForecastResult {
  const mrr = ds.months.map(m => m.mrrCents);
  const deltas: number[] = [];
  for (let i = Math.max(1, mrr.length - 3); i < mrr.length; i++) {
    deltas.push(mrr[i] / mrr[i - 1] - 1);
  }
  const avgGrowthPct =
    (deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0) + growthDeltaPct;
```
(The rest of the function is unchanged.)

- [ ] **Step 4: Implement the scenario modules**

Create `lib/scenario/apply.ts`:

```ts
import type { Dataset } from "../data/types";
import type { ForecastResult, RunwayResult } from "../finance/types";
import { computeRunway } from "../finance/runway";
import { computeForecast } from "../finance/forecast";

/**
 * Forward-looking what-if levers.
 * spendPct: whole percent applied to go-forward spend (the trailing 3-month
 *   window the runway math reads). growthDeltaPct: percentage points added to
 *   monthly MRR growth. oneTimeCents: cash event at the latest month
 *   (positive = injection, negative = cost).
 */
export interface ScenarioParams {
  spendPct: number;
  growthDeltaPct: number;
  oneTimeCents: number;
}

export const BASELINE: ScenarioParams = { spendPct: 0, growthDeltaPct: 0, oneTimeCents: 0 };

export function isBaseline(p: ScenarioParams): boolean {
  return p.spendPct === 0 && p.growthDeltaPct === 0 && p.oneTimeCents === 0;
}

export function applyScenario(ds: Dataset, p: ScenarioParams): Dataset {
  if (isBaseline(p)) return ds;
  const window = new Set(ds.months.slice(-3).map((m) => m.month));
  const factor = 1 + p.spendPct / 100;
  const transactions =
    p.spendPct === 0
      ? ds.transactions
      : ds.transactions.map((t) =>
          window.has(t.date.slice(0, 7))
            ? { ...t, amountCents: Math.round(t.amountCents * factor) }
            : t,
        );
  const months =
    p.oneTimeCents === 0
      ? ds.months
      : ds.months.map((m, i) =>
          i === ds.months.length - 1 ? { ...m, cashCents: m.cashCents + p.oneTimeCents } : m,
        );
  return { ...ds, months, transactions };
}

export interface ScenarioOutcome {
  runway: RunwayResult;
  forecast: ForecastResult;
}

export function computeScenarioOutcome(ds: Dataset, p: ScenarioParams): ScenarioOutcome {
  const s = applyScenario(ds, p);
  return { runway: computeRunway(s), forecast: computeForecast(s, 6, p.growthDeltaPct / 100) };
}
```

Create `lib/scenario/params.ts`:

```ts
import type { ScenarioParams } from "./apply";

export const LIMITS = {
  spendPct: 30,          // ±%
  growthDeltaPct: 5,     // ±pp
  oneTimeCents: 100_000_000, // ±$1M
} as const;

const clamp = (n: number, abs: number) => Math.min(abs, Math.max(-abs, n));

/** Decode from URL query. Invalid or missing values degrade to baseline (0). */
export function decodeScenario(q: { get(k: string): string | null }): ScenarioParams {
  const num = (k: string) => {
    const v = Number(q.get(k));
    return Number.isFinite(v) ? v : 0;
  };
  return {
    spendPct: clamp(Math.round(num("spend")), LIMITS.spendPct),
    growthDeltaPct: clamp(num("growth"), LIMITS.growthDeltaPct),
    oneTimeCents: clamp(Math.round(num("cash")) * 100, LIMITS.oneTimeCents), // URL carries dollars
  };
}

/** Encode to a query string (no leading "?"); only non-default keys. */
export function encodeScenario(p: ScenarioParams): string {
  const q = new URLSearchParams();
  if (p.spendPct !== 0) q.set("spend", String(p.spendPct));
  if (p.growthDeltaPct !== 0) q.set("growth", String(p.growthDeltaPct));
  if (p.oneTimeCents !== 0) q.set("cash", String(Math.round(p.oneTimeCents / 100)));
  return q.toString();
}
```

- [ ] **Step 5: Run tests**

Run: `npm run test:node -- lib/scenario/apply.test.ts lib/scenario/params.test.ts` → PASS.
Run: `npm run test:node` → all green (existing forecast tests unaffected — default param).
Run: `npx tsc --noEmit` → clean.

Note: if the `-30` deep-cut test fails because net burn stays positive, verify against actual numbers with a one-off `node -e` check and adjust that one test's spendPct to a value that flips the sign — the invariant being tested is the Infinity path, not the exact threshold.

- [ ] **Step 6: Commit**

```bash
git add lib/scenario lib/finance/forecast.ts
git -c commit.gpgsign=false commit --no-verify -m "feat: scenario engine with URL param codec"
```

---

### Task 6: Scenario verdict (analyst)

**Files:**
- Create: `lib/analyst/scenarioVerdict.ts`
- Test: `lib/analyst/scenarioVerdict.test.ts`

**Interfaces:**
- Consumes: `ScenarioOutcome`, `ScenarioParams`, `isBaseline` from `../scenario/apply`; `formatUSD` from `../finance/money`.
- Produces: `interface Verdict { severity: "critical" | "warning" | "info"; headline: string; detail: string }` and `scenarioVerdict(baseline: ScenarioOutcome, scenario: ScenarioOutcome, p: ScenarioParams): Verdict`.

- [ ] **Step 1: Write the failing test**

Create `lib/analyst/scenarioVerdict.test.ts`:

```ts
import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { BASELINE, computeScenarioOutcome } from "../scenario/apply";
import { scenarioVerdict } from "./scenarioVerdict";

const ds = generateDataset();
const base = computeScenarioOutcome(ds, BASELINE);

test("baseline params produce a baseline verdict", () => {
  const v = scenarioVerdict(base, base, BASELINE);
  expect(v.headline).toMatch(/Baseline/);
  expect(v.severity).toBe("info");
});

test("raising spend is critical and names the lever", () => {
  const p = { spendPct: 20, growthDeltaPct: 0, oneTimeCents: 0 };
  const v = scenarioVerdict(base, computeScenarioOutcome(ds, p), p);
  expect(v.severity).toBe("critical");
  expect(v.headline).toMatch(/shrinks/);
  expect(v.detail).toMatch(/raising spend 20%/);
});

test("cash-flow-positive scenario is called out", () => {
  const p = { spendPct: -30, growthDeltaPct: 0, oneTimeCents: 0 };
  const v = scenarioVerdict(base, computeScenarioOutcome(ds, p), p);
  expect(v.severity).toBe("info");
  expect(v.headline).toMatch(/default alive/);
});

test("multiple levers are all named", () => {
  const p = { spendPct: -10, growthDeltaPct: 1, oneTimeCents: 50_000_000 };
  const v = scenarioVerdict(base, computeScenarioOutcome(ds, p), p);
  expect(v.detail).toMatch(/cutting spend 10%/);
  expect(v.detail).toMatch(/1pp/);
  expect(v.detail).toMatch(/injection/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:node -- lib/analyst/scenarioVerdict.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement**

Create `lib/analyst/scenarioVerdict.ts`:

```ts
import type { ScenarioOutcome, ScenarioParams } from "../scenario/apply";
import { isBaseline } from "../scenario/apply";
import { formatUSD } from "../finance/money";

export interface Verdict {
  severity: "critical" | "warning" | "info";
  headline: string;
  detail: string;
}

const fmtMo = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)} months` : "indefinite");

function describeLevers(p: ScenarioParams): string {
  const parts: string[] = [];
  if (p.spendPct !== 0)
    parts.push(`${p.spendPct > 0 ? "raising" : "cutting"} spend ${Math.abs(p.spendPct)}%`);
  if (p.growthDeltaPct !== 0)
    parts.push(`${p.growthDeltaPct > 0 ? "adding" : "losing"} ${Math.abs(p.growthDeltaPct)}pp monthly growth`);
  if (p.oneTimeCents !== 0)
    parts.push(`a one-time ${p.oneTimeCents > 0 ? "injection" : "cost"} of ${formatUSD(Math.abs(p.oneTimeCents), { compact: true })}`);
  return parts.join(", ");
}

export function scenarioVerdict(
  baseline: ScenarioOutcome,
  scenario: ScenarioOutcome,
  p: ScenarioParams,
): Verdict {
  if (isBaseline(p)) {
    return {
      severity: "info",
      headline: `Baseline: ${fmtMo(baseline.runway.months)} of runway`,
      detail: `At the current net burn of ${formatUSD(baseline.runway.netBurnCents)}/month, cash runs out around ${baseline.runway.zeroCashDate ?? "—"}. Move the levers to explore a scenario.`,
    };
  }

  const levers = describeLevers(p);

  if (!Number.isFinite(scenario.runway.months)) {
    return {
      severity: "info",
      headline: "This plan is default alive",
      detail: `With ${levers}, monthly revenue covers spend (net ${formatUSD(-scenario.runway.netBurnCents)}/month positive) — runway is no longer the constraint.`,
    };
  }

  const delta = scenario.runway.months - baseline.runway.months;
  const severity =
    scenario.runway.months < 9 ? "critical" : scenario.runway.months < 15 ? "warning" : "info";
  const last = scenario.forecast.projection[scenario.forecast.projection.length - 1];
  return {
    severity,
    headline: `Runway ${delta >= 0 ? "extends" : "shrinks"} to ${fmtMo(scenario.runway.months)} (${delta >= 0 ? "+" : ""}${delta.toFixed(1)})`,
    detail: `With ${levers}, zero-cash moves from ${baseline.runway.zeroCashDate ?? "—"} to ${scenario.runway.zeroCashDate ?? "—"} and MRR projects to ${formatUSD(last.mrrCents, { compact: true })} in 6 months.`,
  };
}
```

- [ ] **Step 4: Run tests**

Run: `npm run test:node -- lib/analyst/scenarioVerdict.test.ts` → PASS. Then `npm run test:node` → all green.

- [ ] **Step 5: Commit**

```bash
git add lib/analyst/scenarioVerdict.ts lib/analyst/scenarioVerdict.test.ts
git -c commit.gpgsign=false commit --no-verify -m "feat: analyst verdict for scenario outcomes"
```

---

### Task 7: App shell (sidebar, mobile nav, review hook)

Engine work is done; from here on tasks are UI (verified by `npx tsc --noEmit`, no unit tests — components stay logic-free, all logic lives in tested `lib/` modules).

**Files:**
- Create: `components/useAnomalyReview.ts`
- Create: `components/shell/Sidebar.tsx`
- Create: `components/shell/Shell.tsx`
- Create: `components/shell/PageTitle.tsx`
- Create: `app/template.tsx` (page-transition fade)
- Modify: `app/layout.tsx`
- Modify: `app/globals.css` (focus rings, range-input accent)

**Interfaces:**
- Consumes: `dataset` from `lib/data/dataset`, `detectAnomalies` (Task 2 ids).
- Produces:
  - `useAnomalyReview(): { statuses: Record<string, ReviewStatus>; hydrated: boolean; setStatus(id: string, s: ReviewStatus | null): void; clearAll(): void }` with `type ReviewStatus = "reviewed" | "dismissed"` — localStorage key `finops.anomalyReview.v1`, cross-component sync via a `finops:review-changed` window event. Task 12 consumes this.
  - `<Shell asOf anomalyIds>{children}</Shell>` wraps every page; `<PageTitle title sub />` used by every page.

- [ ] **Step 1: Write the review hook**

Create `components/useAnomalyReview.ts`:

```tsx
"use client";
import { useCallback, useEffect, useState } from "react";

export type ReviewStatus = "reviewed" | "dismissed";

const KEY = "finops.anomalyReview.v1";
const EVENT = "finops:review-changed";

function read(): Record<string, ReviewStatus> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function useAnomalyReview() {
  const [statuses, setStatuses] = useState<Record<string, ReviewStatus>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => setStatuses(read());
    sync();
    setHydrated(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setStatus = useCallback((id: string, status: ReviewStatus | null) => {
    const next = read();
    if (status) next[id] = status;
    else delete next[id];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const clearAll = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { statuses, hydrated, setStatus, clearAll };
}
```

- [ ] **Step 2: Write the sidebar**

Create `components/shell/Sidebar.tsx`:

```tsx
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
```

- [ ] **Step 3: Write the shell**

Create `components/shell/Shell.tsx`:

```tsx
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
```

- [ ] **Step 4: Write PageTitle**

Create `components/shell/PageTitle.tsx` (server-safe, no `"use client"`):

```tsx
export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <header className="mb-7">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-50">{title}</h1>
      <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{sub}</p>
    </header>
  );
}
```

- [ ] **Step 5: Wire the shell into the root layout**

Replace `app/layout.tsx` with:

```tsx
import "./globals.css";
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { detectAnomalies } from "@/lib/finance/anomalies";
import { Shell } from "@/components/shell/Shell";

export const metadata: Metadata = {
  title: "Northwind AI — Command Center",
  description: "FinOps command center",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const anomalyIds = detectAnomalies(dataset).map((a) => a.id);
  return (
    <html lang="en">
      <body className="font-mono antialiased">
        <Shell asOf={dataset.asOf} anomalyIds={anomalyIds}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
```

- [ ] **Step 6: Add focus/range styles**

Append to `app/globals.css`:

```css
:focus-visible {
  outline: 2px solid rgba(34, 211, 238, 0.6);
  outline-offset: 2px;
  border-radius: 6px;
}

input[type="range"] { accent-color: #22d3ee; }
```

- [ ] **Step 7: Add the page-transition template**

Create `app/template.tsx` (App Router remounts this on every route change, giving each page a subtle fade-in; `prefers-reduced-motion` is already neutralized globally in `globals.css`):

```tsx
"use client";
import { motion } from "framer-motion";

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      {children}
    </motion.div>
  );
}
```

- [ ] **Step 8: Type-check and commit**

Run: `npx tsc --noEmit` → clean. (The old page header now duplicates the sidebar branding — Task 8 fixes the Overview page; that's fine for this commit.)

```bash
git add components/useAnomalyReview.ts components/shell app/layout.tsx app/template.tsx app/globals.css
git -c commit.gpgsign=false commit --no-verify -m "feat: app shell with sidebar nav, mobile menu, anomaly review hook"
```

---

### Task 8: Overview drill-through

**Files:**
- Modify: `components/ui/Panel.tsx` (add `href`/`linkLabel` props)
- Modify: `components/panels/RunwayPanel.tsx`, `ForecastPanel.tsx`, `BurnPanel.tsx`, `VendorPanel.tsx`, `AnomaliesPanel.tsx` (pass href)
- Modify: `components/KpiBar.tsx` (wrap cards in links)
- Modify: `components/AnalystFeed.tsx` (insight → page links)
- Modify: `app/page.tsx` (replace old header with PageTitle, drop old footer)

**Interfaces:**
- Consumes: `PageTitle` from Task 7; `Insight.module` values `"runway" | "burn" | "vendor" | "revenue" | "anomaly"`.
- Produces: `Panel` accepts optional `href?: string; linkLabel?: string`.

- [ ] **Step 1: Add link support to Panel**

Replace the return block of `components/ui/Panel.tsx` (and add the import + props):

```tsx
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
```

- [ ] **Step 2: Point each panel at its page**

In each panel component, add the props to the existing `<Panel …>` opening tag (one-line change each):

- `RunwayPanel.tsx`: `href="/forecast" linkLabel="scenarios"`
- `ForecastPanel.tsx`: `href="/forecast" linkLabel="scenarios"`
- `BurnPanel.tsx`: `href="/transactions" linkLabel="transactions"`
- `VendorPanel.tsx`: `href="/vendors" linkLabel="vendors"`
- `AnomaliesPanel.tsx`: `href="/anomalies" linkLabel="review"`

- [ ] **Step 3: Make KPI cards click through**

In `components/KpiBar.tsx`: add `import Link from "next/link";` and give `Card`'s root div a hover affordance by appending `transition group-hover:border-accent-cyan/30` to its className (the `glass` class provides the border). Then wrap each `<Card …/>` inside its `HoverCard` with a link:

```tsx
      <HoverCard {...cashContext(metrics)}>
        <Link href="/transactions" className="group block">
          <Card label="Cash on hand" ... />
        </Link>
      </HoverCard>
```

Destinations: Cash → `/transactions`, Runway → `/forecast`, Net burn → `/transactions`, MRR → `/forecast`. (Keep every existing Card prop unchanged; only the wrapper changes.)

- [ ] **Step 4: Link insights to pages**

In `components/AnalystFeed.tsx`, add `import Link from "next/link";` and a module→destination map above the component:

```tsx
const moduleLink: Record<Insight["module"], { href: string; label: string }> = {
  runway: { href: "/forecast", label: "run scenarios" },
  burn: { href: "/transactions", label: "see transactions" },
  vendor: { href: "/vendors", label: "explore vendors" },
  revenue: { href: "/forecast", label: "see forecast" },
  anomaly: { href: "/anomalies", label: "review anomaly" },
};
```

Inside the insight `<motion.article>`, after the `<p>…{ins.detail}</p>` line, add:

```tsx
            <Link
              href={moduleLink[ins.module].href}
              className="mt-2 inline-block text-[11px] text-slate-500 transition hover:text-accent-cyan"
            >
              {moduleLink[ins.module].label} →
            </Link>
```

- [ ] **Step 5: Update the Overview page**

In `app/page.tsx`: remove the whole `<header>…</header>` block and the `<footer>…</footer>` block (both now live in the shell), add `import { PageTitle } from "@/components/shell/PageTitle";`, and put `<PageTitle title="Overview" sub="cash · burn · risk at a glance" />` where the header was.

- [ ] **Step 6: Type-check and commit**

Run: `npx tsc --noEmit` → clean. Run `npm run test:node` → still green.

```bash
git add components app/page.tsx
git -c commit.gpgsign=false commit --no-verify -m "feat: overview drills through to detail pages"
```

---

### Task 9: Transactions page

**Files:**
- Create: `components/transactions/TransactionsTable.tsx`
- Create: `app/transactions/page.tsx`

**Interfaces:**
- Consumes: `filterTransactions`, `transactionMonths`, `totalCents`, `TxFilter` (Task 4); `formatUSD`; `PageTitle`.

- [ ] **Step 1: Write the table component**

Create `components/transactions/TransactionsTable.tsx`:

```tsx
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
```

- [ ] **Step 2: Write the page**

Create `app/transactions/page.tsx`:

```tsx
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { PageTitle } from "@/components/shell/PageTitle";
import { TransactionsTable } from "@/components/transactions/TransactionsTable";

export const metadata: Metadata = { title: "Transactions — Northwind AI" };

export default function Page() {
  return (
    <>
      <PageTitle title="Transactions" sub={`every payment · ${dataset.transactions.length} records`} />
      <TransactionsTable transactions={dataset.transactions} />
    </>
  );
}
```

- [ ] **Step 3: Type-check and commit**

Run: `npx tsc --noEmit` → clean.

```bash
git add components/transactions app/transactions
git -c commit.gpgsign=false commit --no-verify -m "feat: transactions page with search, filters, and sorting"
```

---

### Task 10: Vendors page

**Files:**
- Create: `components/vendors/VendorExplorer.tsx`
- Create: `app/vendors/page.tsx`

**Interfaces:**
- Consumes: `vendorSummaries`, `vendorMonthlySeries` (Task 3); `computeConcentration`; `dollars`/`formatUSD`; `PageTitle`. URL contract: `?v=<vendor name>` (used by Task 9 links); selection synced via `history.replaceState`.

- [ ] **Step 1: Write the explorer**

Create `components/vendors/VendorExplorer.tsx`:

```tsx
"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dataset } from "@/lib/data/types";
import { vendorMonthlySeries, vendorSummaries } from "@/lib/finance/vendorSeries";
import { computeConcentration } from "@/lib/finance/concentration";
import { formatUSD } from "@/lib/finance/money";

export function VendorExplorer({ dataset }: { dataset: Dataset }) {
  const summaries = useMemo(() => vendorSummaries(dataset), [dataset]);
  const concentration = useMemo(() => computeConcentration(dataset), [dataset]);
  const requested = useSearchParams().get("v");
  const [selected, setSelected] = useState(
    requested && summaries.some((s) => s.vendor === requested) ? requested : summaries[0].vendor,
  );

  useEffect(() => {
    window.history.replaceState(null, "", `?v=${encodeURIComponent(selected)}`);
  }, [selected]);

  const detail = summaries.find((s) => s.vendor === selected) ?? summaries[0];
  const series = useMemo(
    () => vendorMonthlySeries(dataset, detail.vendor).map((p) => ({ month: p.month.slice(2), spend: p.amountCents / 100 })),
    [dataset, detail.vendor],
  );
  const txs = useMemo(
    () => dataset.transactions.filter((t) => t.vendor === detail.vendor).sort((a, b) => b.date.localeCompare(a.date)),
    [dataset, detail.vendor],
  );
  const flagged = concentration.vendors.find((v) => v.vendor === detail.vendor)?.flagged ?? false;
  const activeMonths = series.filter((p) => p.spend > 0).length || 1;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,320px)_1fr]">
      <section className="glass relative z-10 p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">All vendors</h2>
          <span className="text-[11px] text-slate-500 tnum">HHI {concentration.hhi.toFixed(2)} · {concentration.label}</span>
        </div>
        <ul className="space-y-1">
          {summaries.map((s) => (
            <li key={s.vendor}>
              <button
                onClick={() => setSelected(s.vendor)}
                aria-pressed={s.vendor === detail.vendor}
                className={`w-full rounded-lg px-3 py-2 text-left transition ${
                  s.vendor === detail.vendor ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm text-slate-200">{s.vendor}</span>
                  <span className="shrink-0 text-xs text-slate-400 tnum">{formatUSD(s.totalCents, { compact: true })}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div className="h-full rounded-full bg-accent-cyan/70" style={{ width: `${Math.max(3, s.share * 100)}%` }} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass relative z-10 p-5">
        <div className="mb-1 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-slate-50">{detail.vendor}</h2>
          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
            {detail.category}
          </span>
          {flagged && (
            <span className="rounded bg-accent-rose/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-accent-rose">
              concentration risk
            </span>
          )}
        </div>
        <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Total spend", value: formatUSD(detail.totalCents, { compact: true }) },
            { label: "Avg / active mo", value: formatUSD(Math.round(detail.totalCents / activeMonths), { compact: true }) },
            { label: "Payments", value: String(detail.txCount) },
            { label: "Share of spend", value: `${(detail.share * 100).toFixed(1)}%` },
          ].map((s) => (
            <div key={s.label}>
              <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{s.label}</div>
              <div className="text-lg font-semibold text-slate-50 tnum">{s.value}</div>
            </div>
          ))}
        </div>

        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="vendorFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} interval={2} />
            <YAxis hide />
            <Tooltip
              contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
              formatter={(v) => [formatUSD(Number(v) * 100, { compact: true }), "Spend"]}
            />
            <Area type="monotone" dataKey="spend" stroke="#22d3ee" strokeWidth={2} fill="url(#vendorFill)" />
          </AreaChart>
        </ResponsiveContainer>

        <h3 className="mb-2 mt-5 text-[11px] uppercase tracking-[0.18em] text-slate-500">Payments</h3>
        <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
          {txs.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2 text-sm">
              <span className="text-slate-400 tnum">{t.date}</span>
              <span className="text-slate-200 tnum">{formatUSD(t.amountCents)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Write the page (Suspense required for useSearchParams)**

Create `app/vendors/page.tsx`:

```tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { PageTitle } from "@/components/shell/PageTitle";
import { VendorExplorer } from "@/components/vendors/VendorExplorer";

export const metadata: Metadata = { title: "Vendors — Northwind AI" };

export default function Page() {
  return (
    <>
      <PageTitle title="Vendors" sub="who gets the money · concentration risk" />
      <Suspense fallback={null}>
        <VendorExplorer dataset={dataset} />
      </Suspense>
    </>
  );
}
```

- [ ] **Step 3: Type-check and commit**

Run: `npx tsc --noEmit` → clean.

```bash
git add components/vendors app/vendors
git -c commit.gpgsign=false commit --no-verify -m "feat: vendors page with master-detail explorer"
```

---

### Task 11: Forecast & Scenarios page

**Files:**
- Create: `components/forecast/ScenarioLab.tsx`
- Create: `app/forecast/page.tsx`

**Interfaces:**
- Consumes: `BASELINE`, `computeScenarioOutcome`, `isBaseline`, `ScenarioParams` (Task 5); `decodeScenario`, `encodeScenario`, `LIMITS` (Task 5); `scenarioVerdict` (Task 6); `formatUSD`; `PageTitle`. URL contract: `?spend=&growth=&cash=`.

- [ ] **Step 1: Write the scenario lab**

Create `components/forecast/ScenarioLab.tsx`:

```tsx
"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dataset } from "@/lib/data/types";
import { BASELINE, computeScenarioOutcome, isBaseline, type ScenarioParams } from "@/lib/scenario/apply";
import { decodeScenario, encodeScenario, LIMITS } from "@/lib/scenario/params";
import { scenarioVerdict } from "@/lib/analyst/scenarioVerdict";
import { formatUSD } from "@/lib/finance/money";

const fmtMo = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)} mo` : "∞");

const verdictStyle = {
  critical: "border-accent-rose/40 text-accent-rose",
  warning: "border-accent-amber/40 text-accent-amber",
  info: "border-accent-cyan/40 text-accent-cyan",
} as const;

function Slider({
  label, value, display, min, max, step, onChange,
}: {
  label: string; value: number; display: string;
  min: number; max: number; step: number; onChange: (n: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{label}</span>
        <span className="text-sm font-semibold text-slate-100 tnum">{display}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </label>
  );
}

export function ScenarioLab({ dataset }: { dataset: Dataset }) {
  const sp = useSearchParams();
  const [params, setParams] = useState<ScenarioParams>(() => decodeScenario(sp));

  useEffect(() => {
    const q = encodeScenario(params);
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  }, [params]);

  const baseline = useMemo(() => computeScenarioOutcome(dataset, BASELINE), [dataset]);
  const scenario = useMemo(() => computeScenarioOutcome(dataset, params), [dataset, params]);
  const verdict = scenarioVerdict(baseline, scenario, params);

  const chart = useMemo(() => {
    const hist = dataset.months.slice(-6).map((m) => ({ month: m.month.slice(2), mrr: m.mrrCents / 100 }));
    const base = new Map(baseline.forecast.projection.map((p) => [p.month, p.mrrCents / 100]));
    const future = scenario.forecast.projection.map((p) => ({
      month: p.month.slice(2),
      base: base.get(p.month),
      scen: p.mrrCents / 100,
    }));
    return [...hist, ...future];
  }, [dataset, baseline, scenario]);

  const set = (patch: Partial<ScenarioParams>) => setParams((prev) => ({ ...prev, ...patch }));
  const last = (o: typeof scenario) => o.forecast.projection[o.forecast.projection.length - 1].mrrCents;

  const compare = [
    {
      label: "Runway",
      base: fmtMo(baseline.runway.months),
      scen: fmtMo(scenario.runway.months),
      good: scenario.runway.months >= baseline.runway.months,
    },
    {
      label: "Zero-cash date",
      base: baseline.runway.zeroCashDate ?? "—",
      scen: scenario.runway.zeroCashDate ?? "never",
      good: (scenario.runway.zeroCashDate ?? "9999") >= (baseline.runway.zeroCashDate ?? "9999"),
    },
    {
      label: "Net burn / mo",
      base: formatUSD(baseline.runway.netBurnCents, { compact: true }),
      scen: formatUSD(scenario.runway.netBurnCents, { compact: true }),
      good: scenario.runway.netBurnCents <= baseline.runway.netBurnCents,
    },
    {
      label: "MRR in 6 mo",
      base: formatUSD(last(baseline), { compact: true }),
      scen: formatUSD(last(scenario), { compact: true }),
      good: last(scenario) >= last(baseline),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="glass relative z-10 p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xs uppercase tracking-[0.18em] text-slate-400">Scenario levers</h2>
          {!isBaseline(params) && (
            <button
              onClick={() => setParams(BASELINE)}
              className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 transition hover:border-accent-cyan/50 hover:text-accent-cyan"
            >
              Reset to baseline
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Slider
            label="Go-forward spend" value={params.spendPct}
            display={`${params.spendPct >= 0 ? "+" : ""}${params.spendPct}%`}
            min={-LIMITS.spendPct} max={LIMITS.spendPct} step={1}
            onChange={(n) => set({ spendPct: n })}
          />
          <Slider
            label="MRR growth" value={params.growthDeltaPct}
            display={`${params.growthDeltaPct >= 0 ? "+" : ""}${params.growthDeltaPct}pp / mo`}
            min={-LIMITS.growthDeltaPct} max={LIMITS.growthDeltaPct} step={0.5}
            onChange={(n) => set({ growthDeltaPct: n })}
          />
          <Slider
            label="One-time cash event" value={params.oneTimeCents / 100}
            display={`${params.oneTimeCents >= 0 ? "+" : "−"}${formatUSD(Math.abs(params.oneTimeCents), { compact: true })}`}
            min={-LIMITS.oneTimeCents / 100} max={LIMITS.oneTimeCents / 100} step={25000}
            onChange={(n) => set({ oneTimeCents: Math.round(n) * 100 })}
          />
        </div>
      </section>

      <section className={`glass relative z-10 border-l-2 p-5 ${verdictStyle[verdict.severity]}`}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-semibold text-slate-100">{verdict.headline}</h3>
          <span className="text-[10px] uppercase tracking-widest opacity-70">{verdict.severity}</span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">{verdict.detail}</p>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="glass relative z-10 p-5">
          <h3 className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">Baseline vs scenario</h3>
          <div className="space-y-3">
            {compare.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-slate-400">{row.label}</span>
                <span className="text-right tnum">
                  <span className="text-slate-500">{row.base}</span>
                  <span className="mx-2 text-slate-600">→</span>
                  <span className={row.good ? "text-accent-emerald" : "text-accent-rose"}>{row.scen}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="glass relative z-10 p-5">
          <h3 className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">MRR projection</h3>
          <ResponsiveContainer width="100%" height={180}>
            <ComposedChart data={chart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} />
              <YAxis hide />
              <Tooltip
                contentStyle={{ background: "#0b1120", border: "1px solid #1e293b", borderRadius: 12, fontSize: 12 }}
                formatter={(v, name) => [
                  formatUSD(Number(v) * 100, { compact: true }),
                  name === "mrr" ? "History" : name === "base" ? "Baseline" : "Scenario",
                ]}
              />
              <Line type="monotone" dataKey="mrr" stroke="#34d399" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="base" stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
              <Line type="monotone" dataKey="scen" stroke="#22d3ee" strokeWidth={2} strokeDasharray="5 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write the page**

Create `app/forecast/page.tsx`:

```tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { PageTitle } from "@/components/shell/PageTitle";
import { ScenarioLab } from "@/components/forecast/ScenarioLab";

export const metadata: Metadata = { title: "Forecast & Scenarios — Northwind AI" };

export default function Page() {
  return (
    <>
      <PageTitle title="Forecast & Scenarios" sub="what happens if · shareable via URL" />
      <Suspense fallback={null}>
        <ScenarioLab dataset={dataset} />
      </Suspense>
    </>
  );
}
```

- [ ] **Step 3: Type-check and commit**

Run: `npx tsc --noEmit` → clean.

```bash
git add components/forecast app/forecast
git -c commit.gpgsign=false commit --no-verify -m "feat: forecast page with live scenario levers and analyst verdict"
```

---

### Task 12: Anomalies page

**Files:**
- Create: `components/anomalies/AnomalyQueue.tsx`
- Create: `app/anomalies/page.tsx`

**Interfaces:**
- Consumes: `Anomaly` (with `id`, Task 2); `relatedTransactions` (Task 2); `useAnomalyReview` (Task 7); `formatUSD`; `PageTitle`.
- Produces: `interface AnomalyItem { anomaly: Anomaly; related: Transaction[] }` (exported from `AnomalyQueue.tsx`, assembled server-side by the page).

- [ ] **Step 1: Write the queue component**

Create `components/anomalies/AnomalyQueue.tsx`:

```tsx
"use client";
import { useState } from "react";
import type { Transaction } from "@/lib/data/types";
import type { Anomaly } from "@/lib/finance/types";
import { formatUSD } from "@/lib/finance/money";
import { useAnomalyReview } from "../useAnomalyReview";

export interface AnomalyItem {
  anomaly: Anomaly;
  related: Transaction[];
}

const dot: Record<Anomaly["severity"], string> = {
  critical: "bg-accent-rose shadow-[0_0_10px_#fb7185]",
  warning: "bg-accent-amber shadow-[0_0_10px_#fbbf24]",
};

const statusChip: Record<string, string> = {
  open: "bg-accent-cyan/15 text-accent-cyan",
  reviewed: "bg-accent-emerald/15 text-accent-emerald",
  dismissed: "bg-white/5 text-slate-500",
};

const actionCls =
  "rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 transition hover:border-accent-cyan/50 hover:text-accent-cyan";

export function AnomalyQueue({ items }: { items: AnomalyItem[] }) {
  const { statuses, hydrated, setStatus, clearAll } = useAnomalyReview();
  const [expanded, setExpanded] = useState<string | null>(null);

  const reviewed = items.filter((i) => statuses[i.anomaly.id]).length;

  return (
    <section className="glass relative z-10 p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs text-slate-400 tnum">
          {hydrated ? `${items.length - reviewed} open · ${reviewed} handled` : `${items.length} findings`}
        </span>
        {hydrated && reviewed > 0 && (
          <button onClick={clearAll} className={actionCls}>Reset review state</button>
        )}
      </div>

      {items.length === 0 && <p className="py-10 text-center text-sm text-slate-400">No anomalies detected.</p>}

      <div className="space-y-2">
        {items.map(({ anomaly: a, related }) => {
          const status = (hydrated && statuses[a.id]) || "open";
          const isOpen = expanded === a.id;
          return (
            <article
              key={a.id}
              className={`rounded-xl bg-white/[0.02] transition ${status === "dismissed" ? "opacity-50" : ""}`}
            >
              <button
                onClick={() => setExpanded(isOpen ? null : a.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${dot[a.severity]}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-100">{a.vendor}</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">{a.kind}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${statusChip[status]}`}>{status}</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 tnum">{a.date}</span>
                </span>
                <span className="shrink-0 text-sm text-slate-300 tnum">{formatUSD(a.amountCents, { compact: true })}</span>
                <span className="shrink-0 text-xs text-slate-600">{isOpen ? "▴" : "▾"}</span>
              </button>

              {isOpen && (
                <div className="border-t border-white/5 px-4 py-4">
                  <p className="text-sm leading-relaxed text-slate-300">{a.reason}</p>
                  <h4 className="mb-1.5 mt-4 text-[10px] uppercase tracking-[0.18em] text-slate-500">
                    Underlying transactions
                  </h4>
                  <div className="space-y-1">
                    {related.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-2 text-sm">
                        <span className="text-slate-400 tnum">{t.date}</span>
                        <span className="text-xs text-slate-500">{t.category}</span>
                        <span className="text-slate-200 tnum">{formatUSD(t.amountCents)}</span>
                      </div>
                    ))}
                  </div>
                  {hydrated && (
                    <div className="mt-4 flex gap-2">
                      {status === "open" ? (
                        <>
                          <button onClick={() => setStatus(a.id, "reviewed")} className={actionCls}>Mark reviewed</button>
                          <button onClick={() => setStatus(a.id, "dismissed")} className={actionCls}>Dismiss</button>
                        </>
                      ) : (
                        <button onClick={() => setStatus(a.id, null)} className={actionCls}>Reopen</button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Write the page**

Create `app/anomalies/page.tsx`:

```tsx
import type { Metadata } from "next";
import { dataset } from "@/lib/data/dataset";
import { detectAnomalies } from "@/lib/finance/anomalies";
import { relatedTransactions } from "@/lib/finance/anomalyContext";
import { PageTitle } from "@/components/shell/PageTitle";
import { AnomalyQueue } from "@/components/anomalies/AnomalyQueue";

export const metadata: Metadata = { title: "Anomalies — Northwind AI" };

export default function Page() {
  const anomalies = detectAnomalies(dataset);
  const items = anomalies.map((anomaly) => ({
    anomaly,
    related: relatedTransactions(dataset, anomaly),
  }));
  return (
    <>
      <PageTitle title="Anomalies" sub="review queue · duplicates, spikes, outliers" />
      <AnomalyQueue items={items} />
    </>
  );
}
```

- [ ] **Step 3: Type-check and commit**

Run: `npx tsc --noEmit` → clean.

```bash
git add components/anomalies app/anomalies
git -c commit.gpgsign=false commit --no-verify -m "feat: anomalies review queue with persistent status"
```

---

### Task 13: README + docs polish

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update the README**

First check for uncommitted README edits (`git diff README.md`) — if the working tree has unstaged changes from before this plan, keep them, layering these edits on top. Then:

1. Replace the paragraph starting "A finance command center for an early-stage startup…" so it describes a multi-page app. New text:

```markdown
A finance command center for an early-stage startup. It takes raw transactions and
monthly balances and turns them into decisions across five connected screens: an
Overview dashboard, a searchable Transactions ledger, a Vendor explorer, an
interactive Forecast & Scenarios lab, and an Anomaly review queue. A built-in
analyst reads every metric and explains, in plain English ranked by urgency, what
changed and why — and every number drills through to its detail page.
```

2. After the existing module table, add:

```markdown
### The pages

| Route | What you can do there |
| --- | --- |
| `/` | Overview — KPIs, analyst feed, five report panels; everything clicks through |
| `/transactions` | Search, filter (category/month), and sort every payment |
| `/vendors` | Ranked vendor list with per-vendor spend history and payments (`?v=` shareable) |
| `/forecast` | Scenario levers — spend ±30%, growth ±5pp, one-time cash — with live runway recompute and an analyst verdict; state lives in the URL |
| `/anomalies` | Review queue with underlying transactions; reviewed/dismissed persists in localStorage |
```

3. In "How it's built", add one sentence to the `lib` description list: after the `lib/analyst` paragraph add:

```markdown
**`lib/scenario`** applies what-if levers (go-forward spend, MRR growth delta,
one-time cash events) as a pure dataset transform, so the untouched runway and
forecast functions price any scenario.
```

4. Update the test count line in Engineering notes ("Around 38 unit tests across 14 files") to the actual post-plan numbers (run `npm run test:node` and count test files with `ls lib/**/*.test.ts`).

5. Add an engineering note bullet:

```markdown
- `npm run test:node` runs the suite with a dependency-free Node runner
  (`test/shim/`) — same test files, no vitest worker pool.
```

6. In the Roadmap, delete the line "Persist historical snapshots to show true month-over-month deltas." and keep CSV/Plaid + LLM lines.

- [ ] **Step 2: Commit**

```bash
git add README.md
git -c commit.gpgsign=false commit --no-verify -m "docs: README for the five-page command center"
```

---

### Task 14: Verify, merge, deploy, confirm live

- [ ] **Step 1: Full verification**

Run (sandbox disabled): `npm run test:node` → all green (expect ~55+ tests).
Run: `npx tsc --noEmit` → clean.
Do NOT run `next build` locally (it hangs); Vercel builds in the cloud.

- [ ] **Step 2: Merge to main and push**

```bash
cd /Users/chandanagowda/Desktop/finops
git checkout main
git merge --no-ff feat/command-center-v2 -m "Merge feat/command-center-v2: five-page interactive command center"
git push origin main
```

- [ ] **Step 3: Confirm the Vercel deploy**

Wait ~90 seconds, then:

```bash
curl -s https://finops-command-center.vercel.app/transactions | grep -c "Transactions"
curl -s "https://finops-command-center.vercel.app/forecast?spend=-10" | grep -c "Scenario"
curl -s https://finops-command-center.vercel.app/anomalies | grep -c "Anomalies"
```

Expected: each ≥ 1. If 0 or the old page is served, wait another 60s and retry (up to ~5 min). If the Vercel build failed, the previous deploy stays live — inspect by pushing a fix; the likely culprits are a missing `Suspense` around `useSearchParams` or a type error that `tsc --noEmit` should have caught.

- [ ] **Step 4: Report**

State test counts, the deployed URL, and any deviations from this plan.
