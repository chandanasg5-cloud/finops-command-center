export interface RunwayResult {
  cashCents: number;
  netBurnCents: number;   // avg net monthly burn (outflow - revenue), >0 means losing money
  months: number;         // Infinity if not burning
  zeroCashDate: string | null;
}

export interface CategorySpend { category: string; amountCents: number }
export interface BurnResult {
  grossBurnCents: number;
  netBurnCents: number;
  momChangePct: number;
  byCategory: CategorySpend[];
}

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

export type AnomalyKind = "duplicate" | "spike" | "outlier";
export interface Anomaly {
  id: string;          // `${kind}|${vendor}|${date}|${amountCents}` — stable across runs
  kind: AnomalyKind;
  severity: "critical" | "warning";
  vendor: string;
  date: string;
  amountCents: number;
  reason: string;
}
