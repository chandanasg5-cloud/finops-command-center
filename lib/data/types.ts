export type Category =
  | "payroll" | "cloud" | "marketing" | "saas" | "contractors" | "legal" | "office";

export interface Transaction {
  id: string;
  date: string;        // YYYY-MM-DD
  vendor: string;
  category: Category;
  amountCents: number; // positive = money out
}

export interface MonthPoint {
  month: string;       // YYYY-MM
  cashCents: number;   // cash balance at month end
  mrrCents: number;    // recurring revenue that month
}

export interface Dataset {
  asOf: string;        // YYYY-MM-DD
  months: MonthPoint[];
  transactions: Transaction[];
}
