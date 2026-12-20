import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { GlobalMarketExplorer } from "@/components/market/GlobalMarketExplorer";
import { PsxMarketIntelligence } from "@/components/market/PSXMarketIntelligence";
export { FinancialWorld } from "./app.financial-world";

export const Route = createFileRoute("/app/market-intelligence")({
  head: () => ({ meta: [
    { title: "PSXL — Market Intelligence & Early Signals" },
    { name: "description", content: "Explore global and PSX market data, spot emerging signals and study market movements with PSXL intelligence tools." },
  ] }),
  component: MarketIntelligencePage,
});

export function MarketIntelligencePage() {
  const [tab, setTab] = useState<"global" | "psx">("global");
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3 sm:px-6" style={{borderColor:"var(--hairline)"}}>
        <button type="button" aria-pressed={tab==="global"} onClick={()=>setTab("global")}
          className="rounded-lg border px-4 py-2 text-sm font-semibold transition-colors"
          style={{borderColor:tab==="global"?"var(--color-accent)":"var(--hairline)",background:tab==="global"?"var(--surface-sunken)":"transparent",color:"var(--color-text)"}}>
          Global Markets
        </button>
        <button type="button" aria-pressed={tab==="psx"} onClick={()=>setTab("psx")}
          className="rounded-lg border px-4 py-2 text-sm font-semibold transition-colors"
          style={{borderColor:tab==="psx"?"var(--color-accent)":"var(--hairline)",background:tab==="psx"?"var(--surface-sunken)":"transparent",color:"var(--color-text)"}}>
          PSX Intelligence
        </button>
      </div>
      {tab==="global" ? <GlobalMarketExplorer /> : <PsxMarketIntelligence />}
    </main>
  );
}
