import { dataset } from "@/lib/data/dataset";
import { computeMetrics } from "@/lib/finance/metrics";
import { buildInsights } from "@/lib/analyst/insights";
import { presetQuestions } from "@/lib/analyst/questions";
import { KpiBar } from "@/components/KpiBar";
import { AnalystFeed } from "@/components/AnalystFeed";
import { PageTitle } from "@/components/shell/PageTitle";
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
    <main className="relative">
      <PageTitle title="Overview" sub="cash · burn · risk at a glance" />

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
    </main>
  );
}
