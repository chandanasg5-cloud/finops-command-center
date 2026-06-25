export interface RunwayResult {
  cashCents: number;
  netBurnCents: number;   // avg net monthly burn (outflow - revenue), >0 means losing money
  months: number;         // Infinity if not burning
  zeroCashDate: string | null;
}
