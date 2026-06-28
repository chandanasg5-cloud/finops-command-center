# FinOps Command Center

> **One screen that answers the three questions every founder loses sleep over:**
> *When do we run out of cash? Where is the money going? Is anything broken?*

**🔗 Live demo — https://finops-command-center.vercel.app/**

A finance command center for an early-stage startup. It takes raw transactions and
monthly balances and turns them into decisions: cash runway, burn rate, vendor
concentration risk, a revenue forecast, and automatic anomaly detection — all on a
single dark, animated dashboard. A built-in **AI Analyst** reads every metric and
explains, in plain English ranked by urgency, what changed and why.

No API keys. No network calls. No database. The data is synthetic but realistic, and
the same every run.

---

## What it does

The dashboard is driven by a fictional 18-month company (`2025-01` → `2026-06`) that
starts with $700k in the bank and is quietly running into trouble. The app surfaces it:

| Module | The question it answers | What the demo data shows |
| --- | --- | --- |
| **Cash Runway** | How many months until $0 — and the exact date? | Runway compressing as burn outpaces revenue |
| **Burn Rate** | How fast are we spending, accelerating or not, and on what? | Burn rising month-over-month, led by cloud + payroll |
| **Vendor Concentration** | Are we dangerously dependent on one supplier? | AWS flagged as a single point of failure (HHI index) |
| **Revenue Forecast** | Where is MRR headed, best/worst case? | Growth tapering from ~11%/mo to a near-stall |
| **Payment Anomalies** | Did anything weird happen? | Catches a duplicate Salesforce charge **and** a 3× AWS spike |

### The AI Analyst

Sitting on top of the metrics is the analyst layer. It ranks every finding by severity
(`critical → warning → info`), writes a plain-English headline + detail for each, and
answers preset questions like *"Why did runway drop?"* using the real numbers.

It is deliberately **not** an LLM — it's a deterministic rule engine. So it costs
nothing, needs no network, and gives the identical answer every run. The analyst is
isolated behind a clean interface (`Metrics → Insight[]`), so a real LLM could be
dropped in later without touching the finance core.

---

## How it's built

Data flows in exactly one direction, and each layer is independently testable:

```
lib/data  →  lib/finance  →  lib/analyst  →  app + components
 (seeded)     (pure math)    (narrative)        (UI)
```

- **`lib/data`** — a seeded synthetic dataset. A `mulberry32` PRNG (`rng.ts`) makes
  `generateDataset()` fully deterministic: identical transactions and balances on every
  build. The "story" is baked into the generator on purpose — the AWS spike, the
  Salesforce double-charge, the payroll step-up for two senior hires, a one-off legal
  bill — so the dashboard always has something real to find.

- **`lib/finance`** — the engine. Pure functions, no React, no I/O, no `Date.now()`:
  `runway`, `burn`, `concentration` (Herfindahl–Hirschman Index), `forecast`, and
  `anomalies` (duplicate / spike / outlier detection). `metrics.ts` composes them into
  a single `Metrics` object.

- **`lib/analyst`** — turns `Metrics` into ranked `Insight[]`, plus a Q&A module and a
  glossary that powers the hover-context popovers in the UI.

- **`app` + `components`** — Next.js App Router. A KPI bar, five report panels, and the
  analyst feed, with sparklines, count-up animations, and hover cards explaining every
  term.

### Engineering notes

- **All money is integer cents.** Dollars are formatted only at the UI edge — no
  floating-point rounding bugs anywhere in the math.
- **~38 unit tests across 14 files**, including *story invariants*: tests that assert
  the synthetic company behaves as designed (AWS spikes ~3×, exactly one duplicate
  exists, cash drains as intended). Break the generator and the story tests fail.
- **Zero runtime config** — no env vars, no keys, no services.

---

## Tech stack

Next.js (App Router) · React 18 · TypeScript (strict) · Tailwind CSS · Recharts ·
Framer Motion · Vitest

---

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm test         # finance + analyst engine tests (Vitest)
```

---

## Roadmap

- Replace synthetic data with a real source — Plaid / QuickBooks, or CSV upload.
- Persist historical snapshots to show true month-over-month deltas.
- Optionally swap a real LLM in behind the analyst interface for free-form questions.

---

*Portfolio project — synthetic but realistic data, no keys required.*
