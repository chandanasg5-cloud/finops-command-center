# FinOps Command Center v2 — Multi-Page App Shell

**Date:** 2026-07-02
**Status:** Approved

## Goal

Turn the single static dashboard into a complete, interactive, multi-page command
center. Three gaps to close: interactivity (things the user can *do*), depth (every
number drillable to a detail page), and visual polish. The zero-backend constraint
stays: no database, no API keys, everything computed client-side from the seeded
synthetic dataset. Scenario state lives in the URL; anomaly review status lives in
localStorage.

Out of scope: CSV upload, server-side persistence, real LLM integration.

## Architecture

The existing one-directional data flow is unchanged and remains the foundation:

```
lib/data  ->  lib/finance  ->  lib/analyst  ->  app + components
 (seeded)      (pure math)     (narrative)        (UI)
```

New pure modules slot into the existing layers; the UI grows from one page to an
app shell with five routes. No new runtime dependencies.

### App shell

- Persistent sidebar navigation (desktop) collapsing to a top bar with a hamburger
  menu (mobile). Entries: Overview, Transactions, Vendors, Forecast, Anomalies.
- Company header ("Northwind AI · FinOps Command Center · as of {date}") moves into
  the shell (`app/layout.tsx` + a `Shell` client component) so every page shares it.
- Active-route highlighting via `usePathname`. Subtle page transitions with Framer
  Motion (existing dependency).
- The Anomalies nav entry shows a count badge for unreviewed anomalies.

### Routes

**Overview (`/`)** — the current dashboard, polished and made drillable:
- KPI cards and panels click through to their detail pages (Runway/Forecast panels
  → `/forecast`, Vendor panel → `/vendors`, Anomalies panel → `/anomalies`, Burn
  panel → `/transactions`).
- Analyst insights gain a "view →" link to the relevant page.

**Transactions (`/transactions`)** — full searchable table of all transactions:
- Text search on vendor name; filter by category and by month; sort by date or
  amount (both directions).
- Summary row: count and total of currently filtered transactions.
- Empty state when filters match nothing.
- Vendor names link to `/vendors?v={vendor}`.

**Vendors (`/vendors`)** — master-detail on a single page:
- Left column: vendors ranked by total spend, each with a share-of-spend bar and
  the HHI concentration context carried over from the existing panel.
- Selecting a vendor syncs to `?v={vendor}` in the URL (shareable). Detail view
  shows the vendor's monthly spend chart, category, total/average spend, and its
  transaction list.
- Default selection: the top vendor by spend.

**Forecast & Scenarios (`/forecast`)** — the interactive centerpiece:
- Baseline forecast chart (existing `forecast` output) plus scenario controls:
  - Spend change: −30% to +30% slider.
  - MRR growth delta: adjust the month-over-month growth rate.
  - One-time cash event: injection or cost (e.g. a raise or a big bill).
- The scenario engine recomputes runway and forecast live; baseline vs scenario
  are shown side by side (chart overlay + KPI comparison).
- Analyst verdict: a plain-English sentence describing the scenario outcome, e.g.
  "Cutting spend 15% extends runway from 8.3 to 11.1 months."
- Scenario params are encoded in the URL query so a scenario is shareable and
  survives reload. Default (no params) = baseline.

**Anomalies (`/anomalies`)** — review queue:
- Each anomaly is expandable to show the underlying transaction(s) and a
  plain-English explanation of why it was flagged (duplicate, spike, outlier).
- Mark as reviewed / dismissed; status persists in localStorage keyed by anomaly
  id. Unreviewed count feeds the sidebar badge.
- Clear-all-review-state control for demo purposes.

## New engine modules (pure, no React, no I/O)

- `lib/scenario/apply.ts` — `applyScenario(dataset, params): Dataset`. Transforms
  the dataset (scale go-forward spend, inject a one-time cash event at the latest
  month) so the existing runway/forecast functions run on it *unmodified*; the MRR
  growth delta rides through a new optional `computeForecast` parameter. Params
  type: `{ spendPct: number; growthDeltaPct: number; oneTimeCents: number }` —
  positive `oneTimeCents` is an injection, negative a cost.
- `lib/scenario/params.ts` — encode/decode scenario params to/from URL query
  strings, with clamping and defaults (invalid input degrades to baseline).
- `lib/finance/vendorSeries.ts` — per-vendor monthly spend time series.
- `lib/finance/filters.ts` — transaction search / filter / sort helpers used by
  the Transactions page.
- `lib/analyst/scenarioVerdict.ts` — narrative comparing baseline vs scenario
  metrics (runway delta, zero-cash date shift, framed by severity).

All follow existing conventions: integer cents, deterministic, unit-tested with
Vitest in the same style as the current `lib/` tests.

## State management

- **Scenario state:** URL query params (via `useSearchParams` / `router.replace`),
  decoded by `lib/scenario/params.ts`. No global store.
- **Vendor selection:** URL query param `?v=`.
- **Anomaly review status:** localStorage (`finops.anomalyReview.v1`), read/write
  behind a small hook with an SSR-safe guard; renders as "unreviewed" until
  hydrated.
- **Table filter/sort state:** local component state (not URL) — ephemeral by
  design.

## Error handling

Data is deterministic so failure modes are limited:
- Invalid/malformed URL params (scenario, vendor) clamp or fall back to defaults —
  never crash, never NaN in the UI.
- Filtered-to-empty tables and vendor-not-found show designed empty states.
- localStorage unavailable (private mode) degrades gracefully: review status just
  doesn't persist.

## Visual polish pass

- Consistent panel, table, and control styling on the existing glass/dark theme.
- Tabular numerals for all money figures; consistent compact currency formatting.
- Chart tooltips styled consistently across all charts.
- Hover states, focus-visible rings, and keyboard operability on all interactive
  elements (nav, table headers, sliders, anomaly rows).
- Mobile: sidebar collapses to hamburger; tables scroll horizontally; grids stack.

## Testing

- New pure modules (`scenario/apply`, `scenario/params`, `finance/vendorSeries`,
  `finance/filters`, `analyst/scenarioVerdict`) each get Vitest unit tests,
  including story invariants (e.g. a −15% spend scenario must extend runway; a
  duplicate anomaly must reference exactly two transactions).
- Existing tests must keep passing; the engine's public API is only extended,
  never changed.
- Local environment caveat: `vitest` and `next build` both hang on this machine
  (worker-pool handshake). Verify with `npx tsc --noEmit` for types, run the
  `.test.ts` files via the Node TS shim technique (vitest module shim + ESM
  loader), and rely on the Vercel cloud build (auto-deploy on push to `main`)
  plus the live site for visual verification of each route.
