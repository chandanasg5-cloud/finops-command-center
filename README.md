# FinOps Command Center

> **One command center that answers the three questions every founder loses sleep over:**
> *When do we run out of cash? Where is the money going? Is anything broken?*

**Live demo: https://finops-command-center.vercel.app/**

A finance command center for an early-stage startup. It takes raw transactions and
monthly balances and turns them into decisions across five connected screens: an
Overview dashboard, a searchable Transactions ledger, a Vendor explorer, an
interactive Forecast & Scenarios lab, and an Anomaly review queue. A built-in
analyst reads every metric and explains, in plain English ranked by urgency, what
changed and why — and every number drills through to its detail page.

No API keys. No network calls. No database. The data is synthetic but realistic, and
the same every run.

## What it does

The dashboard is driven by a fictional 18-month company (`2025-01` to `2026-06`) that
starts with $700k in the bank and is quietly running into trouble. The app surfaces it:

| Module | The question it answers | What the demo data shows |
| --- | --- | --- |
| **Cash Runway** | How many months until $0, and the exact date? | Runway compressing as burn outpaces revenue |
| **Burn Rate** | How fast are we spending, accelerating or not, and on what? | Burn rising month over month, led by cloud and payroll |
| **Vendor Concentration** | Are we dangerously dependent on one supplier? | AWS flagged as a single point of failure (HHI index) |
| **Revenue Forecast** | Where is MRR headed, best and worst case? | Growth tapering from about 11%/mo to a near-stall |
| **Payment Anomalies** | Did anything weird happen? | Catches a duplicate Salesforce charge and a 3x AWS spike |

### The pages

| Route | What you can do there |
| --- | --- |
| `/` | Overview — KPIs, analyst feed, five report panels; everything clicks through |
| `/transactions` | Search, filter (category/month), and sort every payment |
| `/vendors` | Ranked vendor list with per-vendor spend history and payments (`?v=` shareable) |
| `/forecast` | Scenario levers — spend ±30%, growth ±5pp, one-time cash — with live runway recompute and an analyst verdict; state lives in the URL |
| `/anomalies` | Review queue with underlying transactions; reviewed/dismissed persists in localStorage |

### The analyst layer

Sitting on top of the metrics is the analyst layer. It ranks every finding by severity
(critical, then warning, then info), writes a plain-English headline and detail for
each, and answers preset questions like *"Why did runway drop?"* using the real numbers.

It is deliberately not an LLM. It's a deterministic rule engine, so it costs nothing,
needs no network, and gives the identical answer every run. The analyst is isolated
behind a clean interface that maps `Metrics` to an array of `Insight` objects, so a
real model could be dropped in later without touching the finance core.

## How it's built

Data flows in exactly one direction, and each layer is independently testable:

```
lib/data  ->  lib/finance  ->  lib/analyst  ->  app + components
 (seeded)      (pure math)     (narrative)        (UI)
```

**`lib/data`** holds a seeded synthetic dataset. A `mulberry32` PRNG (`rng.ts`) makes
`generateDataset()` fully deterministic: identical transactions and balances on every
build. The story is baked into the generator on purpose. The AWS spike, the Salesforce
double-charge, the payroll step-up for two senior hires, a one-off legal bill: all of
it is there so the dashboard always has something real to find.

**`lib/finance`** is the engine. Pure functions, no React, no I/O, no `Date.now()`:
`runway`, `burn`, `concentration` (the Herfindahl-Hirschman index), `forecast`, and
`anomalies` (duplicate, spike, and outlier detection). `metrics.ts` composes them into
a single `Metrics` object.

**`lib/analyst`** turns `Metrics` into ranked insights, plus a Q&A module and a
glossary that powers the hover-context popovers in the UI.

**`lib/scenario`** applies what-if levers (go-forward spend, MRR growth delta,
one-time cash events) as a pure dataset transform, so the untouched runway and
forecast functions price any scenario.

**`app` and `components`** are the Next.js App Router front end: a KPI bar, five report
panels, and the analyst feed, with sparklines, count-up animations, and hover cards
explaining every term.

### Engineering notes

- All money is computed in integer cents. Dollars are formatted only at the UI edge, so
  there are no floating-point rounding bugs anywhere in the math.
- 63 unit tests across 19 files, including story invariants: tests that assert
  the synthetic company behaves as designed (AWS spikes about 3x, exactly one duplicate
  exists, cash drains as intended). Break the generator and the story tests fail.
- `npm run test:node` runs the suite with a dependency-free Node runner
  (`test/shim/`) — same test files, no vitest worker pool.
- Zero runtime config: no env vars, no keys, no services.

## Tech stack

Next.js (App Router), React 18, TypeScript (strict), Tailwind CSS, Recharts,
Framer Motion, Vitest.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm test         # finance + analyst engine tests (Vitest)
```

## Roadmap

- Replace synthetic data with a real source: Plaid, QuickBooks, or CSV upload.
- Optionally swap a real LLM in behind the analyst interface for free-form questions.

---

Portfolio project. Synthetic but realistic data, no keys required.
