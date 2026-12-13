import { createFileRoute } from "@tanstack/react-router";
import { GlobalMarketExplorer } from "@/components/market/GlobalMarketExplorer";
export { FinancialWorld } from "./app.financial-world";

export const Route = createFileRoute("/app/market-intelligence")({
  component: MarketIntelligencePage,
});

export function MarketIntelligencePage() {
  return <GlobalMarketExplorer />;
}
