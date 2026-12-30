import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Quote } from "@/lib/market/types";
import { findPsxCompany } from "@/lib/market/psx-universe";
import { isVerifiedSessionMove } from "@/lib/market/quote-quality";

type Node = {
  symbol: string;
  name: string;
  sector: string;
  value: number;
  changePercent: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Squarified treemap for market-cap / equal-weight performance views. */
function squarify(
  items: Array<{ symbol: string; name: string; sector: string; value: number; changePercent: number }>,
  x: number,
  y: number,
  w: number,
  h: number,
): Node[] {
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  const nodes: Node[] = [];
  let cx = x;
  let cy = y;
  let cw = w;
  let ch = h;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  let i = 0;
  while (i < sorted.length) {
    const vertical = cw >= ch;
    let rowArea = 0;
    let j = i;
    const side = vertical ? ch : cw;
    let bestWorst = Infinity;
    let bestJ = i;
    while (j < sorted.length) {
      rowArea += sorted[j]!.value / total;
      const rowLen = vertical ? cw * rowArea : ch * rowArea;
      let worst = 0;
      let acc = 0;
      for (let k = i; k <= j; k++) {
        const frac = sorted[k]!.value / total / rowArea;
        const other = side * frac;
        const ratio = Math.max(rowLen / other, other / rowLen);
        worst = Math.max(worst, ratio);
      }
      void acc;
      if (worst <= bestWorst) {
        bestWorst = worst;
        bestJ = j;
        j++;
      } else break;
    }
    const slice = sorted.slice(i, bestJ + 1);
    const sliceTotal = slice.reduce((s, n) => s + n.value, 0) / total;
    if (vertical) {
      const rowW = cw * sliceTotal;
      let yy = cy;
      for (const item of slice) {
        const hh = ch * (item.value / total / sliceTotal);
        nodes.push({ ...item, x: cx, y: yy, w: rowW, h: hh });
        yy += hh;
      }
      cx += rowW;
      cw -= rowW;
    } else {
      const rowH = ch * sliceTotal;
      let xx = cx;
      for (const item of slice) {
        const ww = cw * (item.value / total / sliceTotal);
        nodes.push({ ...item, x: xx, y: cy, w: ww, h: rowH });
        xx += ww;
      }
      cy += rowH;
      ch -= rowH;
    }
    i = bestJ + 1;
  }
  return nodes;
}

function perfColor(pct: number): string {
  if (!Number.isFinite(pct)) return "var(--surface-sunken)";
  if (pct > 0) return `color-mix(in srgb, var(--ok) ${Math.min(85, 18 + pct * 8)}%, var(--surface))`;
  if (pct < 0) return `color-mix(in srgb, var(--bad) ${Math.min(85, 18 + Math.abs(pct) * 8)}%, var(--surface))`;
  return "var(--surface-sunken)";
}

/** Stable categorical colour: sector identity is independent of return quality. */
function sectorColor(sector: string): string {
  let hash = 0;
  for (let i = 0; i < sector.length; i++) {
    hash = (hash * 31 + sector.charCodeAt(i)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  return `color-mix(in srgb, hsl(${hue} 58% 52%) 38%, var(--surface))`;
}

export function MarketTreemap({
  quotes,
  height = 520,
  groupBySector = true,
  sizeMode = "equal",
  listings = [],
}: {
  quotes: Quote[];
  height?: number;
  groupBySector?: boolean;
  sizeMode?: "equal" | "absChange";
  listings?: Array<{ symbol: string; name: string; sector?: string }>;
}) {
  const [hover, setHover] = useState<string | null>(null);

  const items = useMemo(() => {
    const verifiedQuotes = quotes.filter((q) => Number.isFinite(q.price) && q.price > 0);
    const quoteSymbols = new Set(verifiedQuotes.map((q) => q.symbol));
    const listingOnly: Quote[] = listings
      .filter((item) => !quoteSymbols.has(item.symbol))
      .map((item) => ({
        symbol: item.symbol,
        exchange: "PSX",
        name: item.name,
        sector: item.sector ?? "Unclassified",
        price: 0,
        change: 0,
        changePercent: Number.NaN,
        currency: "PKR",
        marketState: "UNKNOWN",
        lastUpdated: "",
        meta: { source: "PSX instrument master", fetchedAt: new Date().toISOString(), freshness: "UNAVAILABLE" },
      }));
    return [...verifiedQuotes, ...listingOnly]
      .map((q) => {
        const company = findPsxCompany(q.symbol);
        return {
          symbol: q.symbol,
          name: company?.name ?? q.name ?? q.symbol,
          sector: company?.sector ?? q.sector ?? "Other",
          value:
            sizeMode === "absChange"
              ? Number.isFinite(q.changePercent) ? Math.max(0.01, Math.abs(q.changePercent) + 0.5) : 2
              : company?.marketCapHint === "mega"
                ? 8
                : company?.marketCapHint === "large"
                  ? 5
                  : company?.marketCapHint === "mid"
                    ? 3
                    : 2,
          // Price-only fallback rows must stay neutral; only a quote that
          // passed previous-close validation may drive performance colour.
          changePercent: isVerifiedSessionMove(q) ? q.changePercent : Number.NaN,
        };
      });
  }, [quotes, sizeMode, listings]);

  const nodes = useMemo(() => {
    if (!items.length) return [] as Node[];
    if (!groupBySector) return squarify(items, 0, 0, 100, 100);
    const sectors = [...new Set(items.map((i) => i.sector))];
    const sectorNodes = squarify(
      sectors.map((sector) => {
        const list = items.filter((i) => i.sector === sector);
        return {
          symbol: sector,
          name: sector,
          sector,
          value: list.reduce((s, i) => s + i.value, 0),
          changePercent: list.reduce((s, i) => s + i.changePercent, 0) / Math.max(list.length, 1),
        };
      }),
      0,
      0,
      100,
      100,
    );
    const out: Node[] = [];
    for (const sn of sectorNodes) {
      const list = items.filter((i) => i.sector === sn.sector);
      out.push(...squarify(list, sn.x, sn.y, sn.w, sn.h));
    }
    return out;
  }, [items, groupBySector]);

  if (!items.length) {
    return (
      <div
        className="flex items-center justify-center text-sm"
        style={{ height, border: "1px solid var(--hairline)", color: "var(--ink-3)" }}
      >
        No quote data available for treemap.
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-xl" style={{ height, border: "1px solid var(--hairline)" }}>
      <svg viewBox="0 0 100 100" className="h-full w-full" preserveAspectRatio="none">
        {nodes.map((n) => (
          <Link key={n.symbol} to="/app/companies/$symbol" params={{ symbol: n.symbol }}>
            <g
              onMouseEnter={() => setHover(n.symbol)}
              onMouseLeave={() => setHover(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={n.x + 0.15}
                y={n.y + 0.15}
                width={Math.max(n.w - 0.3, 0)}
                height={Math.max(n.h - 0.3, 0)}
                fill={Number.isFinite(n.changePercent) ? perfColor(n.changePercent) : sectorColor(n.sector)}
                stroke="var(--hairline)"
                strokeWidth={0.15}
                opacity={hover && hover !== n.symbol ? 0.55 : 1}
              />
              {n.w > 6 && n.h > 5 ? (
                <text
                  x={n.x + n.w / 2}
                  y={n.y + n.h / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="var(--color-text)"
                  fontSize={Math.min(3.2, n.w / 4)}
                  fontWeight={600}
                >
                  {n.symbol}
                </text>
              ) : null}
            </g>
          </Link>
        ))}
      </svg>
      {hover ? (
        <div
          className="pointer-events-none absolute bottom-3 left-3 rounded-md px-3 py-2 text-xs shadow-sm"
          style={{ background: "var(--surface)", border: "1px solid var(--hairline)" }}
        >
          {(() => {
            const n = nodes.find((x) => x.symbol === hover);
            if (!n) return null;
            const tone = n.changePercent >= 0 ? "var(--ok)" : "var(--bad)";
            return (
              <>
                <div className="font-semibold">{n.symbol}</div>
                <div style={{ color: "var(--ink-3)" }}>{n.name}</div>
                <div className="tnum mt-1 font-medium" style={{ color: Number.isFinite(n.changePercent) ? tone : "var(--ink-3)" }}>
                  {Number.isFinite(n.changePercent)
                    ? `${n.changePercent >= 0 ? "+" : ""}${n.changePercent.toFixed(2)}%`
                    : `No verified move · ${n.sector}`}
                </div>
              </>
            );
          })()}
        </div>
      ) : null}
    </div>
  );
}
