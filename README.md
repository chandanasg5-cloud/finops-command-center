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
