import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTickerRibbonQuotes } from "@/lib/market/hooks";
import { findPsxCompany } from "@/lib/market/psx-universe";

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

function formatPrice(n: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function MarketTicker({ className = "" }: { className?: string }) {
  const { data: quotes = [], isLoading, isError } = useTickerRibbonQuotes();
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const items = quotes.filter((q) => Number.isFinite(q.price));

  if (isLoading) {
    return (
      <div
        className={`flex h-10 items-center px-4 text-xs ${className}`}
        style={{ borderBottom: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--ink-3)" }}
      >
        Loading PSX ticker…
      </div>
    );
  }

  if (isError || items.length === 0) {
    return (
      <div
        className={`flex h-10 items-center px-4 text-xs ${className}`}
        style={{ borderBottom: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--warn)" }}
      >
        PSX market-watch feed is temporarily unavailable. Retry in a moment.
      </div>
    );
  }

  const row = (
    <>
      {items.map((q) => {
        const up = q.changePercent > 0;
        const down = q.changePercent < 0;
        const color = up ? "var(--ok)" : down ? "var(--bad)" : "var(--ink-2)";
        const company = findPsxCompany(q.symbol);
        return (
          <Link
            key={`${q.exchange}:${q.symbol}`}
            {...(company
              ? { to: "/app/companies/$symbol" as const, params: { symbol: q.symbol } }
              : { to: "/app/market" as const })}
            className="inline-flex shrink-0 items-center gap-2 px-4 py-2 text-xs transition-opacity hover:opacity-80"
          >
            <span className="font-semibold" style={{ color: "var(--color-text)" }}>
              {q.symbol}
            </span>
            <span className="tnum" style={{ color: "var(--ink-2)" }}>
              {formatPrice(q.price)}
            </span>
            <span className="tnum font-medium" style={{ color }}>
              {formatPct(q.changePercent)}
            </span>
          </Link>
        );
      })}
    </>
  );

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ borderBottom: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        className="flex w-max"
        style={{
          animation:
            reduceMotion || paused ? "none" : "psxl-ticker-scroll 80s linear infinite",
        }}
      >
        <div className="flex">{row}</div>
        <div className="flex" aria-hidden>
          {row}
        </div>
      </div>
      <style>{`
        @keyframes psxl-ticker-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
