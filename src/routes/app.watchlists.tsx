import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { FinancialDataTable, SymbolLink, type Column } from "@/components/market/FinancialDataTable";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";
import { fetchMarketPrices } from "@/lib/market-data";
import { findPsxCompany, useMarketStatus } from "@/lib/market";
import { getDemoQuote } from "@/lib/market/hooks";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/watchlists")({
  component: WatchlistsPage,
});

const db = supabase as unknown as SupabaseClient;

type WatchItem = { id: string; symbol: string; exchange: string; note: string | null; created_at: string };

type Row = {
  id: string;
  symbol: string;
  exchange: string;
  name: string;
  price: number | null;
  changePercent: number | null;
  lastUpdated: string | null;
};

function formatPct(n: number) {
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function WatchlistsPage() {
  const { profile } = useAuth();
  const orgId = profile?.org_id;
  const demoMode = orgId === DEMO_ORG_ID;
  const status = useMarketStatus();
  const [symbol, setSymbol] = useState("HBL");
  const [exchange, setExchange] = useState("PSX");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const watchlist = useQuery({
    queryKey: ["universal-financial-watchlist", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (demoMode) {
        const symbols = ["HBL", "UBL", "MCB", "MEBL", "OGDC", "PPL", "POL", "MARI", "PSO", "SNGP", "ENGRO", "EFERT", "FFC", "LUCK", "DGKC", "HUBC", "SYS", "TRG", "AVN", "INDU", "HCAR", "GLAXO", "BAFL", "KEL"];
        return symbols.map((ticker, index) => ({
          id: "demo-watch-" + ticker, symbol: ticker, exchange: "PSX",
          note: index % 4 === 0 ? "Core watch" : index % 4 === 1 ? "Dividend monitor" : index % 4 === 2 ? "Sector peer" : "Research list",
          created_at: new Date(Date.UTC(2026, 11, 1, 12, index)).toISOString(),
        })) satisfies WatchItem[];
      }
      const { data, error } = await db
        .from("financial_watchlist_items")
        .select("id,symbol,exchange,note,created_at")
        .eq("org_id", orgId!)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as WatchItem[];
    },
    staleTime: 30_000,
  });

  const quotes = useQuery({
    queryKey: ["watchlist-quotes", orgId, watchlist.data?.map((w) => `${w.exchange}:${w.symbol}`).join(",")],
    enabled: (watchlist.data?.length ?? 0) > 0,
    queryFn: async () => {
      const items = watchlist.data ?? [];
      if (demoMode) return new Map(items.map((item) => {
        const quote = getDemoQuote(item.symbol);
        return [item.exchange + ":" + item.symbol, {
          price: quote.price, changePercent: quote.changePercent, lastUpdated: quote.lastUpdated,
        }] as const;
      }));
      return fetchMarketPrices(items.map((i) => ({ ticker: i.symbol, exchange: i.exchange })));
    },
    staleTime: 5 * 60_000,
  });

  const rows: Row[] = useMemo(() => {
    return (watchlist.data ?? []).map((item) => {
      const q = quotes.data?.get(`${item.exchange}:${item.symbol}`);
      const company = item.exchange === "PSX" ? findPsxCompany(item.symbol) : undefined;
      return {
        id: item.id,
        symbol: item.symbol,
        exchange: item.exchange,
        name: company?.name ?? item.symbol,
        price: q?.price ?? null,
        changePercent: q?.changePercent ?? null,
        lastUpdated: q?.lastUpdated ?? null,
      };
    });
  }, [watchlist.data, quotes.data]);

  async function save() {
    if (!orgId) return;
    const ticker = symbol.trim().toUpperCase();
    if (!/^[A-Z0-9.^&_-]{1,20}$/.test(ticker)) {
      setNotice("Enter a valid market symbol.");
      return;
    }
    setBusy(true);
    setNotice(null);
    if (demoMode) {
      setNotice("This sample workspace is read-only. Create an account to save your own watchlist.");
      setBusy(false);
      return;
    }
    try {
      const validationUrl = new URL("/api/market-data", window.location.origin);
      validationUrl.searchParams.set("symbol", ticker);
      validationUrl.searchParams.set("exchange", exchange);
      validationUrl.searchParams.set("range", "1mo");
      validationUrl.searchParams.set("interval", "1d");
      validationUrl.searchParams.set("validateOnly", "true");
      const validation = await fetch(`${validationUrl.pathname}${validationUrl.search}`, { cache: "no-store" });
      const result = await validation.json();
      if (!validation.ok || result.valid !== true) {
        setNotice(result.error ?? `Could not verify ${ticker} on ${exchange}.`);
        setBusy(false);
        return;
      }
    } catch {
      setNotice(`Could not verify ${ticker} on ${exchange} because the market-data service is unavailable. Please retry.`);
      setBusy(false);
      return;
    }
    const { error } = await db.from("financial_watchlist_items").insert({
      org_id: orgId,
      symbol: ticker,
      exchange,
    });
    setBusy(false);
    if (error?.code === "23505") setNotice(`${ticker} is already on the watchlist.`);
    else if (error) setNotice(error.message);
    else {
      setNotice(`${ticker} saved.`);
      await watchlist.refetch();
    }
  }

  async function remove(id: string) {
    if (demoMode) {
      setNotice("This sample workspace is read-only.");
      return;
    }
    const { error } = await db.from("financial_watchlist_items").delete().eq("id", id).eq("org_id", orgId!);
    if (error) setNotice(error.message);
    else {
      setNotice("Removed.");
      await watchlist.refetch();
    }
  }

  const columns: Column<Row>[] = [
    {
      key: "symbol",
      label: "Symbol",
      sortValue: (r) => r.symbol,
      render: (r) =>
        r.exchange === "PSX" ? (
          <SymbolLink symbol={r.symbol} />
        ) : (
          <span className="font-semibold">{r.symbol}</span>
        ),
    },
    { key: "name", label: "Name", sortValue: (r) => r.name, render: (r) => r.name },
    { key: "exchange", label: "Market", sortValue: (r) => r.exchange, render: (r) => r.exchange },
    {
      key: "price",
      label: "Last",
      align: "right",
      sortValue: (r) => r.price ?? -Infinity,
      render: (r) => <span className="tnum">{r.price == null ? "—" : r.price.toLocaleString()}</span>,
    },
    {
      key: "change",
      label: "Change %",
      align: "right",
      sortValue: (r) => r.changePercent ?? -Infinity,
      render: (r) =>
        r.changePercent == null ? (
          "—"
        ) : (
          <span className="tnum" style={{ color: r.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}>
            {formatPct(r.changePercent)}
          </span>
        ),
    },
    {
      key: "prediction",
      label: "Predictions",
      render: (r) => (
        <a href={`/app/predictions?symbol=${encodeURIComponent(r.symbol)}&exchange=${encodeURIComponent(r.exchange)}`} className="text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
          Track prediction →
        </a>
      ),
    },
    {
      key: "remove",
      label: "",
      render: (r) => (
        <button type="button" className="text-xs" style={{ color: "var(--ink-3)" }} onClick={() => void remove(r.id)}>
          Remove
        </button>
      ),
    },
  ];

  return (
    <AnalyticalPageLayout
      title="Watchlists"
      subtitle={demoMode ? "24 fictitious PSX symbols with sample prices. This guest workspace is read-only." : "Track verified instruments across supported markets, open each ticker’s prediction workspace, and keep missing quotes distinct from invalid symbols."}
      status={status.data}
    >
      <div className="space-y-4">
        <AnalyticalPanel title="Add symbol">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className="rounded-md px-3 py-2 text-sm"
              style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
              placeholder="Ticker (e.g. HBL or AAPL)"
              aria-label="Ticker"
            />
            <select value={exchange} onChange={(event) => setExchange(event.target.value)} aria-label="Market" className="rounded-md px-3 py-2 text-sm" style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}>
              {["PSX","NYSE","NASDAQ","AMEX","LSE","ASX","TSX","TSE","HKEX","NSE","BSE","SGX","XETRA","TADAWUL","JSE","CRYPTO"].map((market) => <option key={market} value={market}>{market}</option>)}
            </select>
            <button
              type="submit"
              disabled={busy || !orgId || demoMode}
              className="rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-50"
              style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}
            >
              {busy ? "Saving…" : "Add"}
            </button>
          </form>
          {notice ? (
            <p className="mt-2 text-xs" style={{ color: "var(--ink-2)" }}>
              {notice}
            </p>
          ) : null}
        </AnalyticalPanel>

        <AnalyticalPanel
          title="Saved symbols"
          subtitle={`${rows.length} / 100`}
          actions={
            <Link to="/app/financial-world" className="text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
              Connected accounts →
            </Link>
          }
        >
          {!orgId ? (
            <p className="text-sm" style={{ color: "var(--ink-3)" }}>
              Sign in with an organisation to persist a watchlist.
            </p>
          ) : watchlist.isLoading ? (
            <p className="text-sm" style={{ color: "var(--ink-3)" }}>
              Loading watchlist…
            </p>
          ) : (
            <FinancialDataTable rows={rows} columns={columns} initialSortKey="symbol" />
          )}
        </AnalyticalPanel>
      </div>
    </AnalyticalPageLayout>
  );
}
