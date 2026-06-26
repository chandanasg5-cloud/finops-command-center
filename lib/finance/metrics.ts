import type { Dataset } from "../data/types";
import type {
  Anomaly, BurnResult, ConcentrationResult, ForecastResult, RunwayResult,
} from "./types";
import { computeRunway } from "./runway";
import { computeBurn } from "./burn";
import { computeConcentration } from "./concentration";
import { computeForecast } from "./forecast";
import { detectAnomalies } from "./anomalies";

export interface Metrics {
  runway: RunwayResult;
  burn: BurnResult;
  concentration: ConcentrationResult;
  forecast: ForecastResult;
  anomalies: Anomaly[];
}

export function computeMetrics(ds: Dataset): Metrics {
  return {
    runway: computeRunway(ds),
    burn: computeBurn(ds),
    concentration: computeConcentration(ds),
    forecast: computeForecast(ds),
    anomalies: detectAnomalies(ds),
  };
}
