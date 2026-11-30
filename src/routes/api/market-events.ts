import { createFileRoute } from "@tanstack/react-router";
import { normalizeMarketTicker } from "@/lib/market-currency";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
type YahooEvent = { date?: number; amount?: number; numerator?: number; denominator?: number; splitRatio?: string };
export const Route = createFileRoute("/api/market-events")({
  server: { handlers: {
    GET: async ({ request }) => {
      const url = new URL(request.url);
      const symbol = (url.searchParams.get("symbol") ?? "").trim().toUpperCase();
      const exchange = (url.searchParams.get("exchange") ?? "").trim().toUpperCase();
      if (!/^(?:\^)?[A-Z0-9][A-Z0-9.&_-]{0,19}$/.test(symbol) || !/^[A-Z0-9 _.-]{2,40}$/.test(exchange)) return json({ error: "A valid ticker and exchange are required." }, 400);
      if (["PSX","KSE","KARACHI","KARACHI STOCK EXCHANGE"].includes(exchange)) return json({ error: "Yahoo corporate-action history is not used for PSX. Enter events from an official PSX or issuer notice and attach the source URL." }, 501);
      const providerSymbol = normalizeMarketTicker(symbol, exchange);
      if (!providerSymbol) return json({ error: "No market-data provider mapping exists for this exchange." }, 404);
      let result: any = null, providerError: string | null = null;
      for (const host of ["query1.finance.yahoo.com","query2.finance.yahoo.com"]) {
        try {
          const response = await fetch(`https://${host}/v8/finance/chart/${encodeURIComponent(providerSymbol)}?range=5y&interval=1d&events=div%2Csplits`, {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; PSXL/1.0)", Accept: "application/json" },
            signal: AbortSignal.timeout(10000),
          });
          if (!response.ok) { providerError = `HTTP ${response.status}`; continue; }
          const payload = await response.json() as { chart?: { result?: Array<{ meta?: { currency?: string }; events?: { dividends?: Record<string,YahooEvent>; splits?: Record<string,YahooEvent> } }>; error?: { description?: string } } };
          result = payload.chart?.result?.[0] ?? null;
          providerError = payload.chart?.error?.description ?? providerError;
          if (result) break;
        } catch (error) { providerError = error instanceof Error ? error.message : "Provider unavailable"; }
      }
      if (!result) return json({ error: providerError ?? "Historical corporate-action events are unavailable.", provider: "Yahoo Finance" }, 503);
      const currency = (result.meta?.currency ?? "").toUpperCase();
      const sourceUrl = `https://finance.yahoo.com/quote/${encodeURIComponent(providerSymbol)}/history/`;
      const events: Array<Record<string, unknown>> = [];
      for (const [key, event] of Object.entries(result.events?.dividends ?? {})) {
        const timestamp = Number(key), amount = Number(event.amount);
        if (!Number.isFinite(timestamp) || !Number.isFinite(amount) || amount < 0) continue;
        events.push({ action_type: "cash_dividend", ex_date: new Date(timestamp * 1000).toISOString().slice(0,10), cash_per_share: amount, currency, source_event_id: `dividend:${timestamp}`, evidence_url: sourceUrl });
      }
      for (const [key, event] of Object.entries(result.events?.splits ?? {})) {
        const timestamp = Number(key), numerator = Number(event.numerator), denominator = Number(event.denominator);
        if (!Number.isFinite(timestamp) || !Number.isFinite(numerator) || !Number.isFinite(denominator) || numerator <= 0 || denominator <= 0) continue;
        const ratio = numerator / denominator;
        events.push({ action_type: ratio >= 1 ? "split" : "reverse_split", ex_date: new Date(timestamp * 1000).toISOString().slice(0,10), split_ratio: ratio, source_event_id: `split:${timestamp}`, evidence_url: sourceUrl });
      }
      events.sort((a,b)=>String(a.ex_date).localeCompare(String(b.ex_date)));
      return json({ symbol, exchange, providerSymbol, currency, source: "Yahoo Finance", sourceUrl, events, warning: "Provider events are imported as pending. Verify each against an official issuer or exchange announcement before marking it verified." });
    },
  } },
});
