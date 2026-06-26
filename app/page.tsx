import { dataset } from "@/lib/data/dataset";
import { computeMetrics } from "@/lib/finance/metrics";
import { buildInsights } from "@/lib/analyst/insights";
import { presetQuestions } from "@/lib/analyst/questions";
import { KpiBar } from "@/components/KpiBar";
import { AnalystFeed } from "@/components/AnalystFeed";
import RunwayPanel from "@/components/panels/RunwayPanel";
import BurnPanel from "@/components/panels/BurnPanel";
import VendorPanel from "@/components/panels/VendorPanel";
import ForecastPanel from "@/components/panels/ForecastPanel";
import AnomaliesPanel from "@/components/panels/AnomaliesPanel";

export default function Page() {
  const metrics = computeMetrics(dataset);
  const insights = buildInsights(metrics);
  const qa = presetQuestions(metrics);
  const cashSeries = dataset.months.map((m) => m.cashCents);
  const mrrSeries = dataset.months.map((m) => m.mrrCents);

  return (
    <main className="relative mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <header className="relative z-10 mb-7 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">Northwind AI</h1>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">FinOps Command Center</p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <div>as of {dataset.asOf}</div>
          <div className="text-accent-emerald">● live</div>
        </div>
      </header>

      <div className="space-y-5">
        <KpiBar metrics={metrics} cashSeries={cashSeries} mrrSeries={mrrSeries} />
        <AnalystFeed insights={insights} qa={qa} />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <RunwayPanel months={dataset.months} runway={metrics.runway} />
          <ForecastPanel months={dataset.months} forecast={metrics.forecast} />
          <BurnPanel burn={metrics.burn} />
          <VendorPanel concentration={metrics.concentration} />
          <AnomaliesPanel anomalies={metrics.anomalies} />
        </div>
      </div>

      <footer className="relative z-10 mt-10 text-center text-[11px] text-slate-600">
        Synthetic data · deterministic analyst · built as a portfolio demo
      </footer>
    </main>
  );
}
