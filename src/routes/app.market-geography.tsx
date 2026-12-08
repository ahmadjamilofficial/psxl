import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AnalyticalPageLayout } from "@/components/market/AnalyticalPageLayout";
import { MapWorkspace } from "@/components/market/MapWorkspace";
import { useMarketStatus, useMarketUniverseAnalytics } from "@/lib/market";

export const Route = createFileRoute("/app/market-geography")({
  component: MarketGeographyPage,
});

export function MarketGeographyPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();

  return (
    <AnalyticalPageLayout
      title="Market Geography"
      subtitle="Verified headquarters cities for the curated PSX universe. Facility-level sites are never invented."
      status={status.data}
      freshness="END_OF_DAY"
      source="PSXL curated company profiles"
    >
      <MapWorkspace
        selected={selected}
        instrumentCount={universe.data?.symbols.length}
        onSelect={(company) => setSelected(company.symbol)}
      />
    </AnalyticalPageLayout>
  );
}
