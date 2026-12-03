import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { BRAND_NAME, brandText } from "@/lib/brand";
import { LogoIcon } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Check, ChevronRight,
  CircleDot, FileCheck2, FileSpreadsheet, FileText, Fingerprint, GitMerge, Menu,
  ScanSearch, ShieldCheck, TrendingUp, UploadCloud, WalletCards, X,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: brandText("{{brand}} — Every market. One source of truth.") },
      { name: "description", content: "A unified financial workspace for portfolios, broker records, reconciliation, multi-currency ledgers and traceable trade operations." },
      { property: "og:title", content: brandText("{{brand}} — Every market. One source of truth.") },
      { property: "og:description", content: "Bring broker records, portfolios and financial activity into one traceable workspace." },
      { property: "og:url", content: "https://psxl.live/" },
    ],
  }),
  component: Home,
});

const portrait = "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/addecc7d-666f-4342-8290-ed7f7cbbffd6.webp";
const industrial = "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/9340eb08-877d-4d08-91fb-b70754541d98.webp";
const avatars = [
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/300f41b1-3de5-4153-afde-06e15e753ad0.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/bfff4cdf-4fda-4491-ada6-62f3b6236492.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/943b121e-fe72-479f-93ae-aa8cd1650f69.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/c673306f-2b81-4c3d-a7d2-3df61d481abb.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/2e4fcf11-d0fc-4f31-8f7a-dfe751777141.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/ab458fcd-4c2c-426f-8213-21cc3c7274be.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/c1fcd833-5ac9-41e9-9352-fead7e64fa24.webp",
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/4c2b3307-e555-4633-949c-efd3b7e09d82.webp",
];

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
  { icon: WalletCards, title: "One view across accounts", copy: "Bring portfolios, wallets, bank accounts and broker activity into a single financial workspace." },
  { icon: FileCheck2, title: "Records that stay connected", copy: "Import statements and trade confirmations while preserving the source behind every entry." },
  { icon: GitMerge, title: "Reconciliation with context", copy: "Find duplicates, missing activity, fee differences and mismatches before they reach your ledger." },
  { icon: BarChart3, title: "Portfolio intelligence", copy: "Understand performance across supported markets, currencies and asset classes." },
  { icon: Fingerprint, title: "Traceable calculations", copy: "Review FIFO lots, fees and tax outputs with a clear path back to their underlying records." },
  { icon: ShieldCheck, title: "Human-controlled automation", copy: "Let agents prepare and investigate work. Keep approval and posting decisions in your hands." },
];

const workflow = [
  ["01", "Connect", "Import a statement, spreadsheet or supported financial source."],
  ["02", "Normalize", "Turn varied records into a consistent, currency-aware data model."],
  ["03", "Reconcile", "Compare activity, surface exceptions and inspect the supporting evidence."],
  ["04", "Review & post", "Approve verified changes and keep a durable record of what happened."],
];

const statementWords = "A financial workspace should make every record easier to understand, every difference easier to investigate, and every decision easier to trace.".split(" ");

function Home() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { actualTheme } = useTheme();
  const isDark = actualTheme === "dark";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/app/overview", replace: true });
  }, [session, loading, navigate]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  const primaryTo = !loading && session ? "/app/overview" : "/signup";
  const mobileLinks = [
    { label: "Platform", href: "#platform" },
    { label: "How it works", href: "#workflow" },
    { label: "Security", href: "#security" },
    { label: "Coverage", href: "#coverage" },
  ];

  return (
    <main className="psxl-site psxl-editorial min-h-screen overflow-hidden">
      <section className="psxl-hero relative min-h-[760px] h-[100svh] max-h-[1100px] overflow-hidden">
        <DotHands isDark={isDark} />
        <header className="relative z-20 mx-auto grid w-full max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center px-6 pt-7 sm:px-10 lg:px-12">
          <Link to="/" aria-label="PSXL home" className="flex items-center">
            <LogoIcon size={32} />
          </Link>
          <nav aria-label="Main navigation" className="psxl-home-nav hidden items-center justify-self-center gap-6 text-[13px] md:flex">
            <a className="psxl-nav-link" href="#platform">Platform</a><a className="psxl-nav-link" href="#workflow">How it works</a><a className="psxl-nav-link" href="#security">Security</a><a className="psxl-nav-link" href="#coverage">Coverage</a>
          </nav>
          <div className="flex items-center justify-self-end gap-2 sm:gap-3">
            <ThemeToggle surface={false} className="text-[#292929] dark:text-white" />
            <Link to="/signin" className="hidden rounded-full px-4 py-2.5 text-[13px] font-medium text-[#292929] transition hover:bg-black/5 md:inline-flex">Sign in</Link>
            <Link to="/signup" className="psxl-pill hidden text-[13px] sm:inline-flex">Get started <ArrowUpRight size={14} /></Link>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="psxl-mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="relative z-[60] flex size-10 items-center justify-center rounded-full transition-colors md:hidden"
              style={{ color: isDark ? "#f2f2f0" : "#171717", background: isDark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.055)" }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {mobileMenuOpen ? (
                  <motion.span key="close" initial={{ rotate: -90, opacity: 0, scale: .7 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: .7 }} transition={{ duration: .18 }}>
                    <X size={20} strokeWidth={1.8} />
                  </motion.span>
                ) : (
                  <motion.span key="menu" initial={{ rotate: 90, opacity: 0, scale: .7 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: -90, opacity: 0, scale: .7 }} transition={{ duration: .18 }}>
                    <Menu size={20} strokeWidth={1.8} />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </header>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="psxl-mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Main navigation"
              className="fixed inset-0 z-[70] flex min-h-[100svh] flex-col px-7 pb-[max(28px,env(safe-area-inset-bottom))] pt-8 md:hidden"
              style={{ background: isDark ? "#101010" : "#f4f4f0", color: isDark ? "#f2f2f0" : "#171717" }}
              initial={{ x: "100%", opacity: 0.92 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0.92 }}
              transition={{ duration: .48, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between">
                <Link to="/" aria-label="PSXL home" onClick={() => setMobileMenuOpen(false)} className="flex items-center">
                  <LogoIcon size={30} />
                </Link>
                <motion.button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  whileHover={{ rotate: 90, scale: 1.06 }}
                  whileTap={{ scale: .9 }}
                  className="flex size-11 items-center justify-center rounded-full border"
                  style={{ borderColor: isDark ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.16)" }}
                >
                  <X size={21} strokeWidth={1.7} />
                </motion.button>
              </div>

              <nav className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
                {mobileLinks.map((item, index) => (
                  <motion.a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -12, filter: "blur(5px)" }}
                    transition={{ duration: .42, delay: .12 + index * .075, ease: [0.22, 1, 0.36, 1] }}
                    className="text-[clamp(1.65rem,8vw,2.5rem)] font-semibold uppercase tracking-[-.055em] transition-opacity hover:opacity-55"
                    style={{ color: isDark ? "#f2f2f0" : "#171717" }}
                  >
                    {item.label}
                  </motion.a>
                ))}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: .35, delay: .45 }}
                  className="mt-5 flex items-center gap-5"
                >
                  <Link to="/signin" onClick={() => setMobileMenuOpen(false)} className="text-[11px] font-semibold uppercase tracking-[.18em]" style={{ color: isDark ? "#aaa" : "#666" }}>Sign in</Link>
                  <Link to="/signup" onClick={() => setMobileMenuOpen(false)} className="rounded-full px-5 py-3 text-[11px] font-semibold uppercase tracking-[.15em]" style={{ background: isDark ? "#f2f2f0" : "#171717", color: isDark ? "#171717" : "#f4f4f0" }}>Get started <ArrowUpRight size={13} className="ml-1 inline" /></Link>
                </motion.div>
              </nav>

              <div className="flex items-center justify-between text-[9px] font-medium uppercase tracking-[.2em]" style={{ color: isDark ? "#777" : "#999" }}>
                <span>PSXL · Your records, reconciled</span>
                <span>Menu / 0{mobileLinks.length}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="psxl-hero-copy absolute left-1/2 top-1/2 z-10 w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2 px-2 text-center">
          <motion.p initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.6}} className="mb-5 text-[10px] font-semibold uppercase tracking-[.22em] text-[#777]">A clearer view of every trade</motion.p>
          <motion.h1 initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.75,delay:.05}} className="psxl-display">
            <span className="block text-[#999]">Your broker records,</span>
            <span className="block text-[#111]">reconciled.</span>
          </motion.h1>
          <motion.p initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:.7,delay:.15}} className="mx-auto mt-5 max-w-[390px] text-[14px] leading-[1.55] text-[#777] sm:text-[15px]">
            One dependable ledger for your trades, fees and tax records. Agents do the checking. You keep the final say.
          </motion.p>
          <motion.div initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.7,delay:.25}} className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link to={primaryTo} className="psxl-pill text-[13px]">Explore your ledger <ArrowRight size={15} /></Link>
            <a href="#workflow" className="rounded-full px-4 py-3 text-[13px] font-medium text-[#555] transition hover:text-black">See how it works</a>
          </motion.div>
        </div>

      </section>

      <section id="statement" className="psxl-statement-section">
        <div className="psxl-statement-label"><span>● &nbsp; THE PRINCIPLE</span><span>02 / WHY PSXL</span></div>
        <motion.p className="psxl-statement" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.45 }}>
          {statementWords.map((word, index) => (
            <motion.span key={index} variants={{ hidden: { color: "#626262" }, visible: { color: "#f4f4f4" } }} transition={{ duration: reduceMotion ? 0 : 0.28, delay: reduceMotion ? 0 : index * 0.035 }}>{word}{" "}</motion.span>
          ))}
        </motion.p>
        <p className="psxl-statement-sub">Built for the complexity of modern finance.<br /><span>Designed to keep the details connected.</span></p>
      </section>

      <section id="platform" className="psxl-platform-section">
        <div className="psxl-section-heading">
          <div><p className="psxl-dark-kicker">THE PLATFORM / 03</p><h2>Less scattered.<br /><span>More connected.</span></h2></div>
          <p>From a single trade confirmation to a multi-account portfolio, PSXL gives financial activity a consistent structure.</p>
        </div>
        <div className="psxl-feature-grid">
          {capabilities.map((item, index) => {
            const Icon = item.icon;
            return <motion.article key={item.title} className="psxl-feature-card" initial={reduceMotion ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5, delay: index * 0.045 }}>
              <div className="psxl-feature-top"><span>0{index + 1}</span><Icon size={19} strokeWidth={1.45} /></div>
              <h3>{item.title}</h3><p>{item.copy}</p><span className="psxl-feature-arrow"><ArrowUpRight size={15} /></span>
            </motion.article>;
          })}
        </div>
      </section>

      <section id="workflow" className="psxl-workflow-section">
        <div className="psxl-workflow-intro"><p className="psxl-dark-kicker">A CLEAR PROCESS / 04</p><h2>From source<br />to <span>certainty.</span></h2><p>Automation should make the work easier to inspect, not harder to understand. Every stage remains visible.</p><a href="#contact" className="psxl-inline-link">Discuss your workflow <ArrowUpRight size={15} /></a></div>
        <div className="psxl-workflow-list">{workflow.map(([number, title, copy]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{copy}</p></div><ChevronRight size={17} /></article>)}</div>
      </section>

      <section id="security" className="psxl-trust-section">
        <div className="psxl-trust-panel">
          <div className="psxl-trust-copy"><p className="psxl-dark-kicker">CONTROL / 05</p><h2>Trust the process.<br /><span>Verify the details.</span></h2><p>Financial data deserves more than a polished dashboard. PSXL is built around source attribution, reviewable exceptions and controlled changes.</p><div className="psxl-trust-points"><span><ShieldCheck size={15} /> Workspace-level access</span><span><Fingerprint size={15} /> Traceable activity</span><span><CircleDot size={15} /> Human approval</span></div></div>
          <div className="psxl-people-card"><div className="psxl-avatar-grid">{avatars.map((src, index) => <img key={src} src={src} alt={`Editorial portrait ${index + 1}`} loading="lazy" />)}</div><div className="psxl-people-caption"><strong>ONE VIEW.</strong><span>ACROSS YOUR FINANCIAL WORLD.</span></div></div>
          <div className="psxl-audit-card"><div className="psxl-audit-mark"><ShieldCheck size={29} strokeWidth={1.2} /></div><span className="psxl-audit-label">BUILT AROUND</span><strong>Evidence.<br />Not assumptions.</strong><p>Keep records, decisions and calculations connected from import to review.</p><div className="psxl-audit-rule" /><span className="psxl-audit-foot">PSXL / AUDIT-FIRST WORKSPACE</span></div>
          <div className="psxl-trust-side"><img src={portrait} alt="Editorial portrait detail" loading="lazy" /><span>DETAILS MATTER / 06</span></div>
        </div>
      </section>

      <section id="coverage" className="psxl-section scroll-mt-16 px-6 pb-28 pt-12 sm:px-10">
        <div className="psxl-final-cta relative mx-auto max-w-[1120px] overflow-hidden border-y px-6 py-16 text-center sm:px-12 sm:py-20" style={{ borderColor: "var(--psxl-line)" }}>
          <div className="relative z-10 mx-auto max-w-xl">
            <p className="psxl-eyebrow">Start with your records</p>
            <h2 className="psxl-heading">Make every market easier to understand.</h2>
            <p className="mx-auto mt-4 max-w-md text-[14px] leading-7 text-[#777]">Bring portfolios, broker records and financial activity into one place. See what reconciles, what needs review and what is ready to post.</p>
            <Link to={primaryTo} className="psxl-pill mt-8">Create your workspace <ArrowRight size={15}/></Link>
          </div>
        </div>
      </section>

      <footer className="psxl-site-footer"><Link to="/" aria-label="PSXL home"><LogoIcon size={29} tone="onDark" /></Link><span>EVERY MARKET. ONE SOURCE OF TRUTH.</span><div><a href="#platform">Platform</a><a href="#workflow">Workflow</a><a href="#security">Security</a><a href="#coverage">Get started</a></div><small>© {new Date().getFullYear()} {BRAND_NAME}. Not tax or legal advice.</small></footer>
    </main>
  );
}
