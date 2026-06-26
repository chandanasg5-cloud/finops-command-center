# Hover Context for KPIs and Reports — Design

**Date:** 2026-06-25
**Status:** Approved (pending spec review)

## Goal

Add on-hover context to the dashboard's KPI cards and report panels. Hovering a
KPI card or a panel header reveals a glass popover containing a plain-English
**definition** of the metric and a few **supporting figures** not shown on the
card/panel face.

## Scope

In scope:
- 4 KPI cards in `components/KpiBar.tsx` (Cash on hand, Runway, Net burn, MRR).
- 5 report panels (Runway, Forecast, Burn, Vendor, Anomalies), via the shared
  `components/ui/Panel.tsx` header.
- A reusable hover popover component.
- A typed, testable content helper that derives definitions + figures from `Metrics`.

Out of scope:
- No new data fetching; reuse the `metrics` already computed in `app/page.tsx`.
- No click/pin/sticky behavior — hover only.
- No changes to the recharts in-chart tooltips (Runway/Forecast keep theirs).

## Approach

Chosen: **pure CSS group-hover popover** (no JS state). A wrapper sets a Tailwind
`group` on the trigger element and renders an absolutely-positioned glass popover
that fades in on `group-hover`, with `pointer-events-none`. Lightest option, no new
dependencies, SSR-safe, and consistent with the existing styling. Accessibility:
the trigger gets `tabIndex={0}` and `aria-label`, and the popover also reveals on
`group-focus-within` so keyboard users can reach it.

Rejected: JS-stateful tooltip with collision/flip positioning (more code for
marginal gain at these fixed layout positions); Radix UI tooltip (adds a dependency
to a lean project).

## Components

### 1. `components/ui/HoverCard.tsx` (new)

```ts
interface Stat { label: string; value: string }
interface HoverCardProps {
  tip: string;            // one-line definition
  stats?: Stat[];         // optional supporting figures
  children: React.ReactNode;
  className?: string;     // forwarded to the wrapper
}
```

- Renders `<div className="group relative ...">` wrapping `children`.
- Popover: absolutely positioned above the trigger (`bottom-full mb-2`), glass
  styling, `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100`,
  `pointer-events-none`, `transition`, and a high `z` so it sits above neighbours.
- Layout inside popover: `tip` paragraph on top; if `stats` present, a compact
  two-column grid of `label` / `value` below a thin divider.
- Trigger wrapper gets `tabIndex={0}` and `aria-label={tip}`.

### 2. `lib/analyst/glossary.ts` (new) + `lib/analyst/glossary.test.ts`

Pure functions mapping `Metrics` → `{ tip, stats }`. Keeps copy and figure
formatting out of the JSX and unit-testable. Uses `formatUSD` from
`lib/finance/money.ts` for currency stats.

```ts
interface Context { tip: string; stats: Stat[] }

// KPIs — keyed to the four cards
export function cashContext(m: Metrics, raisedCents: number): Context
export function runwayContext(m: Metrics): Context
export function netBurnContext(m: Metrics): Context
export function mrrContext(m: Metrics): Context

// Panels
export function runwayPanelContext(m: Metrics): Context
export function forecastPanelContext(m: Metrics): Context
export function burnPanelContext(m: Metrics): Context
export function vendorPanelContext(m: Metrics): Context
export function anomaliesPanelContext(m: Metrics): Context
```

Content per item (figures all derived from `Metrics`/`ConcentrationResult` etc.):

| Item | tip (definition) | stats |
|------|------------------|-------|
| Cash KPI | "Cash currently on hand, against total capital raised." | Raised; % of raise remaining |
| Runway KPI | "Months of cash left = cash ÷ average net burn." | Net burn / mo; Zero-cash date |
| Net burn KPI | "Net burn = gross spend − revenue, per month." | Gross burn; MoM change |
| MRR KPI | "Monthly recurring revenue, latest month." | Avg growth / mo |
| Runway panel | "Projected cash balance until it reaches zero." | Cash; Net burn / mo; Zero-cash date |
| Forecast panel | "MRR projected forward with a low/high confidence band." | Latest MRR; Avg growth / mo; Horizon (months) |
| Burn panel | "Monthly spend broken down by category (net vs gross)." | Gross burn; Net burn; MoM change |
| Vendor panel | "Spend concentration across vendors (HHI over the window)." | HHI; Concentration label; Top-vendor share |
| Anomalies panel | "Transactions flagged as duplicates, spikes, or outliers." | Total flagged; Critical count |

`raisedCents` for the Cash KPI: the card currently hardcodes "vs $6.0M raised", so
pass `6_000_000_00` as a constant from `page.tsx`/`KpiBar` (single source) rather
than inventing a new dataset field.

### 3. Wire-in

- **`KpiBar.tsx`**: wrap each of the four `Card`s in `HoverCard`, passing the
  matching context. `Card` itself is unchanged; `HoverCard` wraps it and forwards
  grid-cell sizing via `className`.
- **`Panel.tsx`**: add optional `tip?: string` and `stats?: Stat[]` props. When
  `tip` is present, wrap the `<header>` title region in `HoverCard`; otherwise render
  the header as today. Each panel computes its context via the glossary helper and
  passes `tip`/`stats` to `Panel`.

## Data Flow

`app/page.tsx` already computes `metrics`. KPI contexts are computed inside
`KpiBar` from its `metrics` prop; each panel computes its own context from the
metric slice it already receives. No prop-drilling beyond what exists.

## Error Handling / Edge Cases

- Runway `months === Infinity` (not burning): show "—" for months/zero-cash stats
  and a tip noting the company is not currently burning.
- `zeroCashDate === null`: render "—".
- Empty `anomalies`: stats show 0 flagged / 0 critical.
- Popover positioned with `bottom-full`; top-row KPI cards have space above (header
  row). If clipping is observed for the top KPI row during app verification, switch
  those triggers to `top-full` (open downward). Verified visually, not in tests.

## Testing

- **Unit (`glossary.test.ts`)** via the Node TS shim (vitest worker-spawn hangs in
  this repo — see project memory): assert each context function returns the expected
  `tip` and correctly-formatted `stats`, including the Infinity-runway and
  empty-anomalies edge cases.
- **Visual**: run the app and confirm popovers appear on hover for all four KPIs and
  all five panel headers, are readable, and don't clip or block the charts.

## Out of Scope / YAGNI

No pinning, no mobile tap-to-open, no per-stat sparklines, no animation library
usage — CSS transition only.
