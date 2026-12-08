import { createFileRoute, Link } from "@tanstack/react-router";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { useMarketStatus, useMarketUniverseAnalytics } from "@/lib/market";

export const Route = createFileRoute("/app/research")({
  component: ResearchPage,
});

const LINKS = [
  { to: "/app/companies", title: "Company directory", body: "Search listed names, sectors, and EOD quotes." },
  { to: "/app/quantitative-lab", title: "Quantitative Lab", body: "Distributions, correlations, and strategy studies." },
  { to: "/app/market-analysis", title: "Market analysis", body: "Scan observations and documented statistical forecasts." },
  { to: "/app/parser", title: "Ask PSXL", body: "Interpret ledger records with source-linked AI assistance." },
  { to: "/app/investigations", title: "Investigations", body: "Case work on anomalies and evidence." },
  { to: "/app/insights", title: "Ledger insights", body: "Deterministic findings from your posted transactions." },
];

function ResearchPage() {
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();
  const sectors = universe.data?.sectors ?? [];

  return (
    <AnalyticalPageLayout
      title="Research"
      subtitle="PSX company and market research workspace. Claims stay tied to verified data or ledger sources."
      status={status.data}
      freshness={universe.data?.breadth.meta.freshness}
      source={universe.data?.breadth.meta.source}
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {LINKS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="rounded-xl p-4 transition-colors hover:bg-[var(--row-hover)]"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}
          >
            <h2 className="text-sm font-semibold">{item.title}</h2>
            <p className="mt-2 text-xs leading-5" style={{ color: "var(--ink-3)" }}>
              {item.body}
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-5">
        <AnalyticalPanel title="Sector snapshot" subtitle="Average session return in the curated universe">
          {!sectors.length ? (
            <p className="text-sm" style={{ color: "var(--ink-3)" }}>
              Sector aggregates appear when universe quotes load.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {sectors.slice(0, 10).map((s) => (
                <li key={s.sector} className="flex justify-between text-sm">
                  <span>{s.sector}</span>
                  <span
                    className="tnum font-medium"
                    style={{ color: s.returnPercent >= 0 ? "var(--ok)" : "var(--bad)" }}
                  >
                    {s.returnPercent >= 0 ? "+" : ""}
                    {s.returnPercent.toFixed(2)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AnalyticalPanel>
      </div>
    </AnalyticalPageLayout>
  );
}
