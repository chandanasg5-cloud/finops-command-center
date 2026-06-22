# FinOps Command Center — Design Spec

**Date:** 2026-06-22
**Status:** Approved (pending final spec review)
**Type:** Portfolio / demo web application

---

## 1. Purpose & Goals

Build a **finance operating system** for a startup CFO — not a passive dashboard, but a
command center that surfaces what matters, explains *why* things changed, and tells a story.

**Primary goal:** an impressive portfolio/demo piece. Optimize for visual impact, narrative
clarity, and the "wow" of an AI analyst that explains changes in plain language.

**Quality bar:** the dashboard must be **legendary** — not merely functional. Motion,
micro-interactions, depth, glow, and craft should make a viewer stop and stare. This is a
first-class requirement, weighted equally with correctness of the underlying finance math.

**Non-goals (YAGNI):**
- No live integrations (Stripe, Plaid, QuickBooks). Data is synthetic but realistic.
- No real LLM calls. The "AI analyst" is a deterministic, rule-based narrative engine.
- No authentication, multi-user, or persistence layer. Single-page experience.

---

## 2. The Scenario (the story the data tells)

A portfolio demo lives or dies by its data. We model a believable startup whose numbers
carry a dramatic but realistic arc:

> **"Northwind AI"** — a Series A B2B SaaS startup. 18 months of monthly data ending
> June 2026. Raised a $6M Series A; **~$2.1M cash remaining**. MRR grew from ~$40k → ~$180k
> but **growth recently stalled**. Net burn rose ~40% over the last two months, so
> **runway fell from ~11 months to ~7** — the central tension of the demo.

**Dynamics deliberately baked into the data so every module has something real to show:**
- A **3× AWS cloud-cost spike** over two months (drives burn + vendor concentration + an anomaly).
- **Two senior engineering hires** (payroll step-up, contributes to burn increase).
- A **duplicate vendor payment** (a clean payment-anomaly catch).
- A **one-off legal bill** (an outlier anomaly, distinct from a recurring trend).
- **Slowing MRR growth** in recent months (makes the forecast and revenue module interesting).

These are the "changes" the AI analyst exists to explain.

---

## 3. Architecture

**Stack:** Next.js (App Router) + React + TypeScript + Tailwind CSS. Charts via **Recharts**.
Motion via **Framer Motion**. Dark "command center" theme. Deployable to Vercel.

Four clean layers, each independently understandable and testable:

```
lib/data/      Deterministic synthetic dataset (the "story" encoded as numbers)
lib/finance/   Pure finance engine: runway, burn, concentration, forecast, anomalies
lib/analyst/   Rule-based narrative generator: metrics + deltas -> ranked insights
app/ + components/   The legendary UI: KPI bar, analyst feed, five module panels
```

### 3.1 Data layer (`lib/data/`)
A deterministic generator (seeded — stable numbers across runs) that produces:
- **Monthly cash balances** (18 months).
- A **transaction ledger**: vendor payments + payroll, each with date, vendor, category, amount.
- **MRR / customer movements**: starting MRR plus monthly new / expansion / churn deltas.

Committed as generated data so the demo is reproducible and the spec's story is guaranteed.

### 3.2 Finance engine (`lib/finance/`) — pure, unit-tested
Each is a pure function with known-correct answers (the TDD target):
- **Runway:** months of runway = current cash / current net monthly burn; projected zero-cash date.
- **Burn:** gross burn (total outflow), net burn (outflow − revenue), month-over-month change,
  category breakdown.
- **Vendor concentration:** spend per vendor, % of total, **Herfindahl-Hirschman Index (HHI)**
  as a concentration score, and threshold flags (e.g., any vendor > 25% of spend).
- **Revenue forecast:** MRR trend, growth rate, a 6-month forward projection (trend-based) with a
  confidence band (widening with horizon).
- **Anomaly detection:** flags transactions via rules + statistics — duplicates (same vendor+amount
  within a short window), spikes (a recurring category jumping vs its own baseline), and outliers
  (z-score beyond a threshold). Each flagged item carries a severity and a one-line reason.

### 3.3 AI analyst (`lib/analyst/`) — deterministic narrative
Consumes computed metrics and period-over-period deltas; emits a ranked list of **insights**.
Each insight: a severity (critical / warning / info), a headline, a plain-language explanation
that **cites the actual numbers and the driver**, and the module it relates to. Sorted by severity.
Also answers a small set of **preset questions** ("Why did runway drop?", "What's our biggest
risk?") with smart, data-grounded responses assembled from the same insight primitives.

### 3.4 UI (`app/` + `components/`)
One command-center page composed of focused panel components (one component per module).

---

## 4. Data Flow

```
lib/data (seed)  ->  lib/finance (compute metrics + deltas)  ->  lib/analyst (rank insights)
                                      |                                      |
                                      +-------------> app / components <------+
                                                     (render panels + feed)
```

Pure and one-directional: data in, metrics derived, insights ranked, everything rendered.
No module mutates shared state.

---

## 5. Modules (UI panels)

1. **Cash Runway** — headline months-of-runway, current cash, projected zero-cash date.
   Chart: cash balance over time with a dotted forward depletion projection.
2. **Burn Rate** — gross vs net burn, MoM change, trend line, category breakdown.
3. **Vendor Concentration Risk** — top vendors by spend with % of total, an HHI concentration
   score with a qualitative label, and red flags for any vendor over threshold.
4. **Revenue Forecast** — MRR trend, growth rate, 6-month projection with confidence band;
   new / expansion / churn movement.
5. **Payment Anomalies** — list of flagged transactions with severity + a one-line reason.
6. **AI Analyst** (hero element) — ranked insight feed ("what changed and why") plus preset Q&A.

---

## 6. Layout & Visual Design (the "legendary" bar)

- **Top KPI bar:** four glowing stat cards — Cash, Runway, Net Burn, MRR — each with the current
  value, the period delta, and a sparkline. Animated count-up on load.
- **Hero:** the AI Analyst insight feed directly below the KPI bar — prominent, the first thing
  the eye lands on after the headline numbers.
- **Grid:** responsive grid of the five module panels below.
- **Aesthetic:** dark slate background, glassmorphic panels with subtle borders and inner glow,
  cyan / emerald / amber accent system tied to severity, monospace tabular numbers.
- **Motion (first-class):** staggered panel entrance, animated number count-ups, chart draw-in
  animations, hover elevation / glow on cards, smooth transitions on the analyst feed, and a subtle
  ambient background (e.g., faint grid or gradient drift). Motion must feel intentional and crisp,
  never gratuitous or janky. Respect `prefers-reduced-motion`.

---

## 7. Testing Strategy

- **TDD on the finance engine** (`lib/finance/`): pure functions with deterministic,
  known-correct outputs — runway math, burn deltas, HHI, forecast projection, anomaly z-scores
  and duplicate detection. This is the correctness backbone.
- **Analyst engine:** unit tests asserting that the seeded scenario produces the expected
  top-ranked insights (e.g., the runway-drop insight ranks critical and cites the burn increase).
- **UI:** verified by running the app and visual inspection; not heavily unit-tested.

---

## 8. Success Criteria

- App runs locally (`npm run dev`) with zero configuration — no API keys required.
- All five modules render real, internally-consistent numbers derived from one shared dataset.
- The AI analyst correctly explains the central story ("runway fell to ~7 months because net burn
  rose ~40%, driven mainly by a 3× AWS increase and two senior hires").
- The finance engine test suite passes.
- The dashboard looks legendary: polished, animated, cohesive, and screenshot-worthy.
