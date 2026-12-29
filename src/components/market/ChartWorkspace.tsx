import { useEffect, useRef, useState } from "react";
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import { bollinger, ema, sma, synthesizeBarsFromCloses } from "@/lib/market/indicators";
import type { ChartRange, OhlcvBar, PricePoint } from "@/lib/market/types";
import { ChartToolbar, type ChartKind } from "./ChartToolbar";

function cssVar(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

// lightweight-charts has its own color parser and does not understand CSS
// Color 4 values such as oklch() or color-mix(). Keep chart colors in the
// broadly supported hex/rgb formats while leaving the app's CSS theme intact.
function chartColor(name: string, fallback: string) {
  const value = cssVar(name, fallback);
  return /^(?:#[\da-f]{3,8}|rgba?\()/i.test(value) ? value : fallback;
}

export function ChartWorkspace({
  points,
  bars,
  range,
  onRange,
  height = 480,
  emptyMessage = "No historical candles available for this selection.",
  loading,
  error,
  forecast,
  onRefresh,
  refreshing,
}: {
  points: PricePoint[];
  bars?: OhlcvBar[];
  range: ChartRange;
  onRange: (r: ChartRange) => void;
  height?: number;
  emptyMessage?: string;
  loading?: boolean;
  error?: string | null;
  forecast?: {
    points: PricePoint[];
    lower: PricePoint[];
    upper: PricePoint[];
    basePrice: number;
    direction: "up" | "down" | "flat";
  } | null;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [kind, setKind] = useState<ChartKind>("candle");
  const [indicators, setIndicators] = useState({ sma20: true, ema50: false, bb: false });
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const text = chartColor("--color-text", "#292929");
    const hairline = chartColor("--hairline", "rgba(0,0,0,0.12)");
    const chart = createChart(containerRef.current, {
      height,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        // Attribution is provided in the app's legal/about area; avoid the
        // default TradingView watermark on every embedded chart.
        attributionLogo: false,
        textColor: text,
        fontFamily: cssVar("--font-body", "Inter, system-ui, sans-serif"),
      },
      grid: {
        vertLines: { color: hairline },
        horzLines: { color: hairline },
      },
      rightPriceScale: { borderColor: hairline },
      timeScale: { borderColor: hairline, timeVisible: true },
      crosshair: { mode: 0 },
    });
    chartRef.current = chart;

    const ro = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [height]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({ height });

    // Clear previous series by recreating chart content via remove+add is awkward;
    // lightweight-charts v5: remove all series through chart.removeSeries.
    const existing = (chart as unknown as { _privateSeries?: ISeriesApi<"Line">[] });
    void existing;

    // Rebuild by removing chart children via a fresh approach: store series locally.
  }, [height]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    // Remove all series — iterate known refs via a disposable list on the chart object.
    const bag = (chart as unknown as { __psxlSeries?: ISeriesApi<"Candlestick" | "Line" | "Area" | "Histogram">[] });
    for (const s of bag.__psxlSeries ?? []) {
      try {
        chart.removeSeries(s);
      } catch {
        /* already removed */
      }
    }
    bag.__psxlSeries = [];

    // Lightweight Charts requires strictly ascending, unique time values.
    // Some long-history feeds repeat a timestamp; setData rejects those series
    // and the chart can appear blank even though the API returned observations.
    const byTimestamp = new Map<number, PricePoint>();
    for (const point of points) {
      if (Number.isFinite(point.time) && Number.isFinite(point.price) && point.price > 0) {
        byTimestamp.set(Math.floor(point.time / 1000), point);
      }
    }
    const orderedPoints = [...byTimestamp.values()].sort((a, b) => a.time - b.time);
    if (!orderedPoints.length) return;

    const rawBars = bars && bars.length ? bars : synthesizeBarsFromCloses(orderedPoints);
    const uniqueBars = new Map<number, OhlcvBar>();
    for (const bar of rawBars) {
      if (Number.isFinite(bar.time) && Number.isFinite(bar.close) && bar.close > 0) {
        uniqueBars.set(Math.floor(bar.time / 1000), bar);
      }
    }
    const candleBars = [...uniqueBars.values()].sort((a, b) => a.time - b.time).map((b) => ({
      time: Math.floor(b.time / 1000) as Time,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));

    const ok = chartColor("--ok", "#25845b");
    const bad = chartColor("--bad", "#bd453a");
    const ink = chartColor("--color-text", "#292929");
    const ink2 = chartColor("--ink-2", "#666666");

    let main: ISeriesApi<"Candlestick" | "Line" | "Area">;
    if (kind === "candle") {
      main = chart.addSeries(CandlestickSeries, {
        upColor: ok,
        downColor: bad,
        borderUpColor: ok,
        borderDownColor: bad,
        wickUpColor: ok,
        wickDownColor: bad,
      });
      (main as ISeriesApi<"Candlestick">).setData(candleBars);
    } else if (kind === "area") {
      main = chart.addSeries(AreaSeries, {
        lineColor: ink,
        topColor: "rgba(0,0,0,0.12)",
        bottomColor: "rgba(0,0,0,0)",
        lineWidth: 2,
      });
      (main as ISeriesApi<"Area">).setData(
        orderedPoints.map((p) => ({ time: Math.floor(p.time / 1000) as Time, value: p.price })),
      );
    } else {
      main = chart.addSeries(LineSeries, { color: ink, lineWidth: 2 });
      (main as ISeriesApi<"Line">).setData(
        points.map((p) => ({ time: Math.floor(p.time / 1000) as Time, value: p.price })),
      );
    }
    bag.__psxlSeries!.push(main);

    const closes = orderedPoints.map((p) => p.price);
    const times = orderedPoints.map((p) => Math.floor(p.time / 1000) as Time);

    if (indicators.sma20) {
      const values = sma(closes, 20);
      const series = chart.addSeries(LineSeries, { color: ink2, lineWidth: 1, title: "SMA20" });
      series.setData(
        values
          .map((v, i) => (v == null ? null : { time: times[i]!, value: v }))
          .filter((x): x is { time: Time; value: number } => x != null),
      );
      bag.__psxlSeries!.push(series);
    }
    if (indicators.ema50) {
      const values = ema(closes, 50);
      const series = chart.addSeries(LineSeries, { color: chartColor("--info", "#426f9b"), lineWidth: 1, title: "EMA50" });
      series.setData(
        values
          .map((v, i) => (v == null ? null : { time: times[i]!, value: v }))
          .filter((x): x is { time: Time; value: number } => x != null),
      );
      bag.__psxlSeries!.push(series);
    }
    if (indicators.bb) {
      const bb = bollinger(closes, 20, 2);
      for (const [arr, color] of [
        [bb.upper, "var(--warn)"],
        [bb.lower, "var(--warn)"],
        [bb.mid, ink2],
      ] as const) {
        const series = chart.addSeries(LineSeries, {
          color: chartColor(color.replace("var(", "").replace(")", ""), "#999999"),
          lineWidth: 1,
        });
        series.setData(
          arr
            .map((v, i) => (v == null ? null : { time: times[i]!, value: v }))
            .filter((x): x is { time: Time; value: number } => x != null),
        );
        bag.__psxlSeries!.push(series);
      }
    }

    // Overlay forecast on the same price/time scale as the observed ticker.
    if (forecast?.points.length && forecast.basePrice > 0) {
      const rising = forecast.direction === "up";
      const falling = forecast.direction === "down";
      const tint = rising ? "rgba(22,163,74,0.18)" : falling ? "rgba(220,38,38,0.18)" : "rgba(100,116,139,0.14)";
      const edge = rising ? "#16a34a" : falling ? "#dc2626" : "#64748b";
      const area = chart.addSeries(AreaSeries, {
        baseValue: { type: "price", price: forecast.basePrice },
        lineColor: edge, topColor: tint, bottomColor: tint, lineWidth: 1,
      });
      area.setData(forecast.points.map((p) => ({ time: Math.floor(p.time / 1000) as Time, value: p.price })));
      bag.__psxlSeries!.push(area);
      const median = chart.addSeries(LineSeries, { color: edge, lineWidth: 3, title: "PSXL forecast P50", lineStyle: 2 });
      median.setData(forecast.points.map((p) => ({ time: Math.floor(p.time / 1000) as Time, value: p.price })));
      bag.__psxlSeries!.push(median);
      for (const [seriesPoints, title] of [[forecast.lower, "P10"], [forecast.upper, "P90"]] as const) {
        const bound = chart.addSeries(LineSeries, { color: edge, lineWidth: 1, lineStyle: 2, title: `Forecast ${title}` });
        bound.setData(seriesPoints.map((p) => ({ time: Math.floor(p.time / 1000) as Time, value: p.price })));
        bag.__psxlSeries!.push(bound);
      }
    }

    // Volume histogram when present
    if (candleBars.some((b) => typeof b.volume === "number")) {
      const vol = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      vol.setData(
        candleBars.map((b) => ({
          time: b.time,
          value: b.volume ?? 0,
          color: b.close >= b.open ? ok : bad,
        })),
      );
      bag.__psxlSeries!.push(vol);
    }

    createSeriesMarkers(main, []);
    chart.timeScale().fitContent();
  }, [points, bars, kind, indicators, forecast]);

  const toggle = (key: string) =>
    setIndicators((prev) => ({ ...prev, [key]: !prev[key as keyof typeof prev] }));

  const requestFs = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen();
  };

  const overlay = loading
    ? "Loading chart…"
    : error
      ? error
      : !points.length
        ? emptyMessage
        : null;

  return (
    <div ref={shellRef} className="flex h-full min-h-[320px] flex-col gap-3 bg-surface p-3" style={{ border: "1px solid var(--hairline)" }}>
      <ChartToolbar
        range={range}
        onRange={onRange}
        kind={kind}
        onKind={setKind}
        indicators={indicators}
        onToggleIndicator={toggle}
        onFullscreen={requestFs}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />
      <div className="relative w-full flex-1" style={{ minHeight: height }}>
        <div ref={containerRef} className="h-full w-full" style={{ minHeight: height, visibility: overlay ? "hidden" : "visible" }} />
        {overlay ? (
          <div
            className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm"
            style={{ color: error ? "var(--bad)" : "var(--ink-3)" }}
          >
            {overlay}
          </div>
        ) : null}
      </div>
    </div>
  );
}
