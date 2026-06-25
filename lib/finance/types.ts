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
