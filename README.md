# Northwind AI — FinOps Command Center

**🔗 Live demo: https://finops-command-center.vercel.app/**

A finance command center for an early-stage startup that turns raw financial data
into decisions. One screen answers the questions that keep founders up at night:
**How long until we run out of cash? Where is the money going? Is anything going wrong?**

It tracks **cash runway, burn rate, vendor concentration risk, revenue forecasts,
and payment anomalies** — and a built-in **AI analyst** reads all of it and explains,
in plain English ranked by urgency, what changed and why. It automatically catches a
duplicate vendor payment and a 3× spike in cloud spend without being told to look.

> Portfolio demo — synthetic but realistic data, **no API keys required**.

## What it shows

| Module | Question it answers |
| --- | --- |
| **Cash Runway** | How many months until the money runs out (and the exact zero-cash date)? |
| **Burn Rate** | How fast are we spending, is it accelerating, and on what? |
| **Vendor Concentration** | Are we dangerously dependent on one supplier? (flags AWS) |
| **Revenue Forecast** | Where is MRR headed, with a best/worst-case band? |
| **Payment Anomalies** | Did anything weird happen? (catches a duplicate charge + a spend spike) |

The **AI Analyst** panel sits on top: it ranks every finding by severity, writes a
plain-English summary, and answers preset questions (e.g. *"Why did runway drop?"*)
using the real numbers. It is **not** an LLM — it's a deterministic rule engine, so
it costs nothing, needs no network, and gives the same answer every run. The analyst
layer is isolated, so a real LLM could be swapped in behind the same interface later.

## Architecture

Four layers, data flows in one direction — `data → finance → analyst → UI`:

- `lib/data` — deterministic, seeded synthetic dataset (identical numbers every run).
- `lib/finance` — pure, fully unit-tested engine: runway, burn, vendor concentration
  via the **HHI** index, forecasting, and anomaly detection. No React, no I/O, no
  `Date.now()` — so the hard logic is testable in complete isolation.
- `lib/analyst` — rule-based narrative engine that ranks insights and answers questions.
- `app` + `components` — dark, animated command-center UI (Next.js App Router).

**Engineering notes**
- All money is computed in **integer cents**, formatted to dollars only at the UI edge
  (avoids floating-point rounding bugs).
- **32 unit tests**, including "story invariants" that assert the synthetic company
  behaves as designed (cash drains to ~$2M, AWS spikes 3×, exactly one duplicate exists).
- Zero runtime config — `npm run dev` works with no env vars or keys.

## Tech stack

Next.js (App Router) · React · TypeScript (strict) · Tailwind CSS · Recharts · Framer Motion · Vitest

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # finance + analyst engine tests
```

## Roadmap

- Connect a real data source (Plaid / QuickBooks) or CSV upload in place of synthetic data.
- Persist historical snapshots to show real month-over-month deltas.
- Optionally layer a real LLM behind the analyst interface for free-form questions.
