import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { brandText } from "@/lib/brand";
import { HomeNavbar } from "@/components/site/HomeNavbar";
import { Footer } from "@/components/site/Footer";
import { ProductShowcase } from "@/components/site/ProductShowcase";
import { useTheme } from "@/lib/theme-context";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, FileSpreadsheet, FileText, GitMerge, ScanSearch, ShieldCheck, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PSXL — Pakistan Stock Market Intelligence, PSX Forecasts & Portfolio Reconciliation" },
      { name: "description", content: "Explore probabilistic PSX and KSE-100 market analysis, historical price scenarios, data-quality context, broker-record reconciliation and reviewable portfolio workflows with PSXL." },
      { name: "keywords", content: "PSX AI prediction, Pakistan stock market forecast, KSE-100 prediction, PSX market direction, AI stock analysis Pakistan, stock market up or down, Pakistan Stock Exchange analysis, AI market intelligence" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "author", content: "PSXL" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "PSXL" },
      { property: "og:title", content: "PSXL — Pakistan Stock Market Intelligence, PSX Forecasts & Portfolio Reconciliation" },
      { property: "og:description", content: "Explore PSX market scenarios, data quality, portfolio records and broker reconciliation. Forecasts are estimates, not guarantees." },
      { property: "og:url", content: "https://psxl.live/" },
      { property: "og:image", content: "https://psxl.live/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "PSXL — Pakistan Stock Market Intelligence, PSX Forecasts & Portfolio Reconciliation" },
      { name: "twitter:description", content: "Explore whether PSX stocks may move up or down with AI-powered market analysis and probabilistic forecasts." },
      { name: "twitter:description", content: "Explore probabilistic PSX scenarios, data freshness and broker-record reconciliation with PSXL." },
      { name: "twitter:image", content: "https://psxl.live/og-image.png" },
    ],
    links: [{ rel: "canonical", href: "https://psxl.live/" }],
  }),
  component: Home,
});

const HAND_SHEET = "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261030_025250_100df7b8-31fd-4614-aa4a-c1b7d5b6b273.png&w=1600&q=85";
const SOURCES = {
  leftPoint: [0, 0.06, 0.47, 0.40],
  rightPoint: [0.53, 0.06, 0.47, 0.40],
  leftOpen: [0, 0.55, 0.47, 0.40],
  rightOpen: [0.53, 0.55, 0.47, 0.40],
} as const;

function hash(a: number, b: number) {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
function smooth(a: number, b: number, x: number) {
  const v = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return v * v * (3 - 2 * v);
}
function mixAt(t: number, on: number, off: number, duration: number) {
  return smooth(on, on + duration, t) * (1 - smooth(off, off + duration, t));
}

function DotHands({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const visible = canvas?.getContext("2d");
    if (!canvas || !visible) return;
    let frame = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let step = 6;
    let rowStep = 12;
    let radius = 2.7;
    let fieldA: HTMLCanvasElement;
    let fieldB: HTMLCanvasElement;
    let ctxA: CanvasRenderingContext2D | null = null;
    let ctxB: CanvasRenderingContext2D | null = null;
    let imageReady = false;
    let tiles: HTMLCanvasElement[] = [];
    let start = performance.now();
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      const sheet = document.createElement("canvas");
      sheet.width = image.naturalWidth;
      sheet.height = image.naturalHeight;
      const sheetCtx = sheet.getContext("2d");
      if (!sheetCtx) return;
      sheetCtx.drawImage(image, 0, 0);
      tiles = Object.values(SOURCES).map(([sx, sy, sw, sh]) => {
        const tile = document.createElement("canvas");
        tile.width = 420;
        tile.height = Math.round(420 * sh * image.naturalHeight / (sw * image.naturalWidth));
        const tileCtx = tile.getContext("2d");
        if (tileCtx) {
          tileCtx.imageSmoothingQuality = "high";
          tileCtx.drawImage(sheet, sx * image.naturalWidth, sy * image.naturalHeight, sw * image.naturalWidth, sh * image.naturalHeight, 0, 0, tile.width, tile.height);
        }
        return tile;
      });
      imageReady = true;
      resize();
    };
    image.src = HAND_SHEET;

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      visible!.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = Math.max(5, width / 205);
      rowStep = step * 2.05;
      cols = Math.ceil(width / step);
      rows = Math.ceil(height / rowStep);
      radius = step * 0.46;
      fieldA = document.createElement("canvas");
      fieldB = document.createElement("canvas");
      fieldA.width = fieldB.width = cols;
      fieldA.height = fieldB.height = rows;
      ctxA = fieldA.getContext("2d", { willReadFrequently: true })!;
      ctxB = fieldB.getContext("2d", { willReadFrequently: true })!;
    }

    function drawPose(ctx: CanvasRenderingContext2D, leftTile: HTMLCanvasElement, rightTile: HTMLCanvasElement, t: number) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, cols, rows);
      ctx.setTransform(cols / width, 0, 0, rows / height, 0, 0);
      const portrait = height > width;
      const hw = width * (portrait ? 0.66 : 0.53);
      const hh = hw * (0.40 * 1520) / (0.47 * 2688);
      const cy = height * (portrait ? 0.66 : 0.54);
      const loopAngle = (Math.PI * 2 * t) / 20;
      for (const isLeft of [true, false]) {
        const phase = isLeft ? 0 : Math.PI;
        const reach = (0.035 * Math.sin(loopAngle + phase) + 0.012 * Math.sin(2 * loopAngle + 1.3 + phase)) * width;
        const scale = 1 + 0.07 * Math.sin(loopAngle + 0.9 + phase);
        const rotation = (isLeft ? 1 : -1) * 0.045 * Math.sin(loopAngle + 2.1 + phase);
        const x = isLeft ? reach - width * 0.045 : width - hw + width * 0.045 - reach;
        const pivot = isLeft ? 0 : width;
        ctx.save();
        ctx.translate(pivot, cy);
        ctx.rotate(rotation);
        ctx.scale(scale, scale);
        ctx.translate(-pivot, -cy);
        ctx.drawImage(isLeft ? leftTile : rightTile, x, cy - hh / 2, hw, hh);
        ctx.restore();
      }
    }

    function render(elapsed: number) {
      if (!imageReady || !ctxA || !ctxB) return;
      const t = elapsed % 20;
      drawPose(ctxA, tiles[0], tiles[1], t);
      drawPose(ctxB, tiles[2], tiles[3], t);
      const a = ctxA.getImageData(0, 0, cols, rows).data;
      const b = ctxB.getImageData(0, 0, cols, rows).data;
      visible!.clearRect(0, 0, width, height);
      visible!.fillStyle = isDark ? "#f2f2f0" : "#0d0d0d";
      const tick = Math.floor(t * 7);
      const portrait = height > width;
      for (let j = 0; j < rows; j++) {
        const shift = hash(j, tick) > 0.965 ? Math.round((hash(tick, j) - 0.5) * 8) : 0;
        for (let i = 0; i < cols; i++) {
          const seed = 0.55 * hash(i, j) + 0.45 * hash(j * 3.1, 7.7);
          const mix = i < cols / 2 ? mixAt(t, 6.2, 14.6, 1.6) : mixAt(t, 2.4, 10.4, 1.6);
          const sampleX = Math.max(0, Math.min(cols - 1, i - shift));
          const index = (j * cols + sampleX) * 4;
          const data = seed < mix ? b : a;
          let value = Math.max(0, Math.min(1, (1 - data[index] / 255 - 0.16) / 0.42));
          value *= 0.86 + 0.14 * Math.sin(t * 3.2 + seed * 40);
          const cx = Math.abs((i + 0.5) / cols - 0.5);
          value *= smooth(0.035, 0.11, cx);
          const ey = ((j + 0.5) * rowStep / height - (portrait ? 0.33 : 0.385)) / (portrait ? 0.11 : 0.085);
          const ex = cx / (portrait ? 0.44 : 0.2);
          value *= smooth(0.85, 1.25, Math.hypot(ex, ey));
          if (mix > 0.001 && mix < 0.999 && Math.abs(seed - mix) < 0.12) {
            value *= Math.abs(seed - mix) / 0.12;
            if (hash(i + tick, j) <= 0.4) value *= 0.3;
          }
          const levels = [0, 0.26, 0.52, 0.78, 1];
          let level = 0;
          for (const candidate of levels) if (value >= candidate - 0.13) level = candidate;
          if (level <= 0) continue;
          const r = level === 0.26 ? radius * 0.38 : radius * level;
          visible!.beginPath();
          visible!.arc((i + 0.5) * step, (j + 0.5) * rowStep, r, 0, Math.PI * 2);
          visible!.fill();
        }
      }
    }

    function animate(now: number) {
      render((now - start) / 1000);
      frame = requestAnimationFrame(animate);
    }
    (window as Window & { __render?: (t: number) => void }).__render = render;
    resize();
    frame = requestAnimationFrame(animate);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      delete (window as Window & { __render?: (t: number) => void }).__render;
    };
  }, [isDark]);
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

const capabilities = [
  { icon: ScanSearch, title: "Spot early market signals", copy: "Scan price action, market breadth and available data for patterns that may point to emerging opportunities." },
  { icon: TrendingUp, title: "Explore price forecasts", copy: "Review model-based price paths, possible outcomes and forecast ranges before you plan your next move." },
  { icon: GitMerge, title: "Compare market scenarios", copy: "Look at different time horizons and understand how changing conditions could affect the outlook." },
  { icon: FileText, title: "Research what moves markets", copy: "Bring market context and available financial information together to ask better questions." },
  { icon: FileSpreadsheet, title: "Test your strategy", copy: "Use quantitative tools to examine ideas against historical data before relying on them." },
  { icon: ShieldCheck, title: "Keep your decisions grounded", copy: "See the data source, freshness and limits behind each insight. No forecast is a promise." },
];

const workflow = [
  ["01", "Scan", "Review available market data and early signals."],
  ["02", "Explore", "Compare price patterns, forecasts and possible scenarios."],
  ["03", "Research", "Understand the evidence, risks and data limits."],
  ["04", "Prepare", "Build your own plan before the market opens."],
];

function Home() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && session) navigate({ to: "/app/overview", replace: true });
  }, [session, loading, navigate]);
  const primaryTo = !loading && session ? "/app/overview" : "/signup";
  const { actualTheme } = useTheme();
  const isDark = actualTheme === "dark";

  return (
    <main className="psxl-editorial min-h-screen overflow-hidden">
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {"@type":"Organization","@id":"https://psxl.live/#organization","name":"PSXL","url":"https://psxl.live/","slogan":"Built for investors by investors"},
            {"@type":"WebSite","@id":"https://psxl.live/#website","name":"PSXL","url":"https://psxl.live/","publisher":{"@id":"https://psxl.live/#organization"},"inLanguage":"en"},
            {"@type":"SoftwareApplication","name":"PSXL","applicationCategory":"FinanceApplication","operatingSystem":"Web","description":"AI-powered market intelligence and probabilistic direction analysis for Pakistan Stock Exchange securities.","url":"https://psxl.live/","publisher":{"@id":"https://psxl.live/#organization"}}
          ]
        })}} />

      <section className="psxl-hero relative min-h-[760px] h-[100svh] max-h-[1100px] overflow-hidden">
        <DotHands isDark={isDark} />
        <HomeNavbar />

        <div className="psxl-hero-copy absolute left-1/2 top-1/2 z-10 w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2 px-2 text-center">
          <motion.p initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.6}} className="mb-5 text-[10px] font-semibold uppercase tracking-[.22em] text-[#777]">Built for investors by investors</motion.p>
          <motion.h1 initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.75,delay:.05}} className="psxl-display mx-auto max-w-[900px] text-balance leading-[0.98]">
            <span className="block text-[#999]">Will the market</span>
            <span className="block text-[#111]">go up or down?</span>
            <span className="block text-[#111]">Ask PSXL AI.</span>
          </motion.h1>
          <motion.p initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:.7,delay:.15}} className="mx-auto mt-5 max-w-[390px] text-[14px] leading-[1.55] text-[#777] sm:text-[15px]">
            Explore probabilistic direction analysis for PSX stocks and the KSE-100. Review forecast ranges, data freshness and model caveats alongside portfolio and broker-record workflows.
          </motion.p>
          <motion.div initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.7,delay:.25}} className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link to={primaryTo} className="psxl-pill text-[13px]">Explore market direction <ArrowRight size={15} /></Link>
            <Link to="/demo" className="rounded-full border border-black/15 px-4 py-3 text-[13px] font-medium text-[#333] transition hover:border-black/30 hover:bg-black/5">Try without login</Link>
          </motion.div>
        </div>

      </section>

      <section className="psxl-section px-6 py-20 sm:px-10 lg:py-24">
        <div className="mx-auto grid max-w-[1120px] gap-8 rounded-2xl border px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[1.1fr_.9fr] lg:items-center" style={{ borderColor: "var(--psxl-line)", background: "color-mix(in srgb, var(--color-accent) 5%, transparent)" }}>
          <div>
            <p className="psxl-eyebrow">Built for the gap</p>
            <h2 className="psxl-heading">A clearer view of what could happen next.</h2>
          </div>
          <p className="text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>PSXL brings together the operational side of investing: portfolio records, broker data, market context, reconciliation, tax workflows, and explainable analysis. Start with the sources and markets your workspace supports, then build a more complete picture over time.</p>
        </div>
      </section>

      <section id="platform" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-32">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-14 max-w-[620px] text-center">
            <p className="psxl-eyebrow">The platform</p>
            <h2 className="psxl-heading">See more. Know more. Move earlier.</h2>
            <p className="mt-4 text-[14px] leading-7 text-[#777]">PSXL is a multi-market investment operations workspace. It combines portfolio and market views with document intelligence, reconciliation, deterministic calculations, and a traceable financial record.</p>
          </div>
          <div className="psxl-capability-list border-y" style={{ borderColor: "var(--psxl-line)" }}>
            {capabilities.map((item, index) => (
              <motion.article key={item.title} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ duration: .45, delay: index * .035 }} className="grid grid-cols-[34px_1fr] gap-4 border-b py-5 last:border-b-0 sm:grid-cols-[56px_1fr] sm:gap-6 sm:py-6" style={{ borderColor: "var(--psxl-line)" }}>
                <span className="pt-1 font-mono text-[11px] tabular-nums" style={{ color: "var(--psxl-muted)" }}>0{index + 1}</span>
                <div className="grid gap-1.5 sm:grid-cols-[.8fr_1.2fr] sm:items-baseline sm:gap-8">
                  <h3 className="text-[16px] font-medium tracking-[-.025em]">{item.title}</h3>
                  <p className="max-w-[560px] text-[13px] leading-6" style={{ color: "var(--psxl-muted)" }}>{item.copy}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <ProductShowcase />

      <section id="workflow" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto grid max-w-[1120px] gap-14 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
          <div className="max-w-md">
            <p className="psxl-eyebrow">A simple workflow</p>
            <h2 className="psxl-heading">From market signals to a move you understand.</h2>
            <p className="mt-5 text-[14px] leading-7 text-[#777]">No blind guesses. Review the signals, evidence and limits behind each insight. Your decisions stay yours.</p>
            <Link to="/how-it-works" className="mt-8 inline-flex items-center gap-2 text-[13px] font-semibold text-[#111]">Explore the workflow <ArrowUpRight size={15}/></Link>
          </div>
          <div className="divide-y divide-[#e8e8e4] border-y border-[#e8e8e4]">
            {workflow.map(([number,title,copy]) => <div key={number} className="grid grid-cols-[48px_1fr] gap-4 py-6 sm:grid-cols-[64px_1fr]">
              <span className="pt-1 font-mono text-[12px] text-[#aaa]">{number}</span>
              <div><h3 className="text-[16px] font-semibold tracking-tight text-[#171717]">{title}</h3><p className="mt-1.5 text-[13px] leading-6 text-[#777]">{copy}</p></div>
            </div>)}
          </div>
        </div>
      </section>

      <section className="psxl-section overflow-hidden px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto max-w-[1120px]">
          <div className="grid gap-8 border-y py-10 sm:grid-cols-[.8fr_1.2fr] sm:gap-14 sm:py-14" style={{ borderColor: "var(--psxl-line)" }}>
            <div>
              <p className="psxl-eyebrow">Inside your workspace</p>
              <h2 className="psxl-heading">See the signals behind the next move.</h2>
            </div>
            <div className="flex flex-col justify-center gap-5">
              <p className="max-w-[620px] text-[15px] leading-7" style={{ color: "var(--psxl-muted)" }}>Every imported record keeps its source. Every exception has a reason. Every approved change leaves a trail you can inspect.</p>
              <div className="grid grid-cols-3 gap-3 border-t pt-5" style={{ borderColor: "var(--psxl-line)" }}>
                <div><p className="text-[10px] uppercase tracking-[.14em]" style={{ color: "var(--psxl-muted)" }}>Records</p><p className="mt-2 text-[13px] font-medium">Source-linked</p></div>
                <div><p className="text-[10px] uppercase tracking-[.14em]" style={{ color: "var(--psxl-muted)" }}>Exceptions</p><p className="mt-2 text-[13px] font-medium">Reviewable</p></div>
                <div><p className="text-[10px] uppercase tracking-[.14em]" style={{ color: "var(--psxl-muted)" }}>Changes</p><p className="mt-2 text-[13px] font-medium">Traceable</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="security" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto grid max-w-[1120px] gap-10 border-y border-[#e7e7e3] py-12 md:grid-cols-3 md:gap-8">
          <div className="md:col-span-1"><p className="psxl-eyebrow">Trust by design</p><h2 className="psxl-heading">Every number has a source.</h2></div>
          <div className="md:col-span-2 grid gap-7 sm:grid-cols-2">
            <div><ShieldCheck size={19} className="mb-3 text-[#222]"/><h3 className="text-[14px] font-semibold text-[#222]">Private by organisation</h3><p className="mt-2 text-[13px] leading-6 text-[#777]">Workspace-scoped access controls keep financial records separated and protected.</p></div>
            <div><ShieldCheck size={19} className="mb-3 text-[#222]"/><h3 className="text-[14px] font-semibold text-[#222]">Traceable changes</h3><p className="mt-2 text-[13px] leading-6 text-[#777]">Review decisions and ledger updates retain their provenance for later inspection.</p></div>
          </div>
        </div>
      </section>

      <section id="coverage" className="psxl-section scroll-mt-16 px-6 pb-28 pt-12 sm:px-10">
        <div className="psxl-final-cta relative mx-auto max-w-[1120px] overflow-hidden border-y px-6 py-16 text-center sm:px-12 sm:py-20" style={{ borderColor: "var(--psxl-line)" }}>
          <div className="relative z-10 mx-auto max-w-xl">
            <p className="psxl-eyebrow">Start before the opening bell</p>
            <h2 className="psxl-heading">Get ahead before the market opens.</h2>
            <p className="mx-auto mt-4 max-w-md text-[14px] leading-7 text-[#777]">Explore AI-powered market intelligence, spot potential opportunities and prepare for the trading day with a clearer view of what could happen next.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3"><Link to="/signup" className="psxl-pill">Create your workspace <ArrowRight size={15}/></Link><Link to="/demo" className="rounded-full border px-4 py-3 text-[13px] font-medium" style={{ borderColor: "var(--psxl-line)" }}>Try without login</Link></div>
          </div>
        </div>
      </section>


      <section id="faq" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto max-w-[900px]">
          <div className="mb-10 max-w-[620px]">
            <p className="psxl-eyebrow">Frequently asked questions</p>
            <h2 className="psxl-heading">What is PSXL?</h2>
            <p className="mt-4 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>Straight answers about the platform, its supported workflows, and where it fits in an investor's toolkit.</p>
          </div>
          <div className="divide-y border-y" style={{ borderColor: "var(--psxl-line)" }}>
            <article className="py-6">
              <h3 className="text-[16px] font-semibold">What is PSXL?</h3>
              <p className="mt-2 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>PSXL is a market-intelligence and investment-operations workspace. It helps users explore probabilistic PSX scenarios and organise portfolio records, broker documents and reconciliation workflows. It is not a broker or a source of guaranteed trading signals.</p>
            </article>
            <article className="py-6">
              <h3 className="text-[16px] font-semibold">Can PSXL guarantee profits before the market opens?</h3>
              <p className="mt-2 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>No platform can guarantee market profits. PSXL helps you study available market data, spot potential signals and explore forecast scenarios before the trading day begins. Markets are uncertain, and forecasts can be wrong.</p>
            </article>
            <article className="py-6">
              <h3 className="text-[16px] font-semibold">Can PSXL automatically sync every broker account?</h3>
              <p className="mt-2 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>PSXL supports document and spreadsheet imports, alongside integrations for supported providers. Direct broker connectivity is provider-dependent; PSXL does not claim universal connectivity to every brokerage or depository.</p>
            </article>
            <article className="py-6">
              <h3 className="text-[16px] font-semibold">Does PSXL know exactly what the market will do?</h3>
              <p className="mt-2 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>No. PSXL uses available data and models to show possible outcomes, not certain results. Data may be delayed, and new events can change the outlook. Use the information as research, not a promise or personal investment advice.</p>
            </article>
            <article className="py-6">
              <h3 className="text-[16px] font-semibold">What makes PSXL useful before the opening bell?</h3>
              <p className="mt-2 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>PSXL brings market views, price patterns, forecasts and quantitative tools into one place, helping you prepare questions and research possible opportunities before the trading day starts.</p>
            </article>
            <article className="py-6">
              <h3 className="text-[16px] font-semibold">Who is PSXL built for?</h3>
              <p className="mt-2 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>PSXL is built for self-directed investors, active traders, and financial operations teams that need a clearer view across accounts, broker records, transactions, and supporting documents.</p>
            </article>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
