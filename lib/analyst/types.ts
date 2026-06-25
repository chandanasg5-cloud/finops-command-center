export interface Insight {
  id: string;
  severity: "critical" | "warning" | "info";
  module: "runway" | "burn" | "vendor" | "revenue" | "anomaly";
  headline: string;
  detail: string;
}
