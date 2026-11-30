import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { brandText, BRAND_NAME } from "@/lib/brand";
import { LogoIcon } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "@/lib/theme-context";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, FileSpreadsheet, FileText, Fingerprint, GitMerge, Menu, ScanSearch, ShieldCheck, TrendingUp, UploadCloud, X } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: brandText("{{brand}} — Reconciliation, Ledger & Trade Audit") },
      { name: "description", content: brandText("Bring broker records into one reliable ledger. Reconcile trades, detect discrepancies and calculate traceable FIFO gains.") },
      { property: "og:title", content: brandText("{{brand}} — Your broker records, reconciled") },
      { property: "og:description", content: "A clear, auditable source-to-ledger workspace for active traders." },
      { property: "og:url", content: "https://psxl.live/" },
    ],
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
  { icon: UploadCloud, title: "Bring every record together", copy: "Import broker statements, PDFs, spreadsheets and trade exports into one consistent workspace." },
  { icon: ScanSearch, title: "Find what does not reconcile", copy: "Surface missing trades, duplicate fills, fee differences and withholding-tax mismatches." },
  { icon: GitMerge, title: "Post with an audit trail", copy: "Keep source attribution, review decisions and reversible ledger changes attached to every record." },
  { icon: TrendingUp, title: "Calculate with deterministic logic", copy: "Trace FIFO lots and capital gains through reproducible calculations — not generated arithmetic." },
  { icon: Fingerprint, title: "Keep every decision explainable", copy: "Know which records were matched, which need review and why an agent reached its conclusion." },
  { icon: ShieldCheck, title: "Stay in control", copy: "Agents prepare the work. You decide what gets approved and posted to your canonical ledger." },
];

const workflow = [
  ["01", "Connect", "Upload a statement or bring in a supported source."],
  ["02", "Reconcile", "Normalize records and compare them against your ledger."],
  ["03", "Review", "Inspect exceptions, evidence and agent recommendations."],
  ["04", "Post", "Approve verified changes with a traceable audit history."],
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const mobileLinks = [
    { label: "Platform", href: "#platform" },
    { label: "How it works", href: "#workflow" },
    { label: "Security", href: "#security" },
    { label: "Coverage", href: "#coverage" },
  ];

  return (
    <main className="psxl-editorial min-h-screen overflow-hidden">
      <section className="psxl-hero relative min-h-[760px] h-[100svh] max-h-[1100px] overflow-hidden">
        <DotHands isDark={isDark} />
        <header className="relative z-20 mx-auto flex w-full max-w-[1240px] items-center justify-between px-6 pt-7 sm:px-10 lg:px-12">
          <Link to="/" aria-label="PSXL home" className="flex items-center">
            <LogoIcon size={32} />
          </Link>
          <nav className="hidden items-center gap-8 text-[13px] text-[#3a3a3a] md:flex">
            <a className="transition-colors hover:text-black" href="#platform">Platform</a><a className="transition-colors hover:text-black" href="#workflow">How it works</a><a className="transition-colors hover:text-black" href="#security">Security</a><a className="transition-colors hover:text-black" href="#coverage">Coverage</a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle surface={false} className="text-[#292929] dark:text-white" />
            <Link to="/signin" className="hidden rounded-full px-4 py-2.5 text-[13px] font-medium text-[#292929] transition hover:bg-black/5 md:inline-flex">Sign in</Link>
            <Link to="/signup" className="psxl-pill hidden text-[13px] sm:inline-flex">Get started <ArrowUpRight size={14} /></Link>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="psxl-mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="relative z-[80] flex size-10 items-center justify-center rounded-full transition-colors md:hidden"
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
              initial={{ clipPath: "circle(0% at 94% 5%)" }}
              animate={{ clipPath: "circle(150% at 94% 5%)" }}
              exit={{ clipPath: "circle(0% at 94% 5%)" }}
              transition={{ duration: .58, ease: [0.22, 1, 0.36, 1] }}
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

        <div className="psxl-hero-copy absolute left-1/2 top-[20%] z-10 w-[min(92vw,760px)] -translate-x-1/2 px-2 text-center sm:top-[21%]">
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

        <div className="absolute bottom-8 left-0 z-10 flex w-full flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 text-[12px] font-medium tracking-tight text-[#898989] sm:bottom-11 sm:gap-x-12 sm:text-[14px]">
          <span className="flex items-center gap-2"><FileText size={16} /> PSX · Pakistan</span>
          <span className="flex items-center gap-2"><TrendingUp size={16} /> NSE · India</span>
          <span className="flex items-center gap-2"><FileSpreadsheet size={16} /> CSV · XLSX · PDF</span>
        </div>
      </section>

      <section id="platform" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-32">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-14 max-w-[620px] text-center">
            <p className="psxl-eyebrow">The platform</p>
            <h2 className="psxl-heading">Clarity from the first import to the final entry.</h2>
            <p className="mt-4 text-[14px] leading-7 text-[#777]">PSXL turns scattered broker records into a structured, reviewable and explainable financial ledger.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((item, index) => {
              const Icon = item.icon;
              return <motion.article key={item.title} initial={{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.18}} transition={{duration:.5,delay:index*.045}} className="psxl-feature">
                <div className="mb-7 flex size-10 items-center justify-center rounded-full bg-[#ecece8] text-[#171717]"><Icon size={18} strokeWidth={1.65}/></div>
                <h3 className="text-[15px] font-semibold tracking-[-.02em] text-[#171717]">{item.title}</h3>
                <p className="mt-2.5 text-[13px] leading-6 text-[#777]">{item.copy}</p>
                <div className="mt-7 h-px w-full bg-[#e9e9e5]"/>
                <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-[#777]">Built for traceability <ArrowUpRight size={12}/></span>
              </motion.article>;
            })}
          </div>
        </div>
      </section>

      <section id="workflow" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto grid max-w-[1120px] gap-14 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
          <div className="max-w-md">
            <p className="psxl-eyebrow">A simple workflow</p>
            <h2 className="psxl-heading">From source to a ledger you can trust.</h2>
            <p className="mt-5 text-[14px] leading-7 text-[#777]">No black box posting. Each stage is visible, and every material decision remains yours.</p>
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

      <section className="psxl-section px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 max-w-xl text-center">
            <p className="psxl-eyebrow">Inside your workspace</p>
            <h2 className="psxl-heading">A ledger that tells you what changed — and why.</h2>
          </div>
          <div className="psxl-preview mx-auto max-w-[980px]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9e9e5] px-5 py-4 sm:px-7">
              <div className="flex items-center gap-2.5"><span className="size-2 rounded-full bg-[#161616]"/><span className="text-[13px] font-semibold text-[#222]">Ledger overview</span></div>
              <span className="rounded-full bg-[#efefeb] px-3 py-1.5 text-[10px] font-medium text-[#666]">Illustrative workspace</span>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-3 sm:p-7">
              {[["Records reviewed","2,481"],["Needs attention","12"],["Reconciliation rate","98.4%"]].map(([label,value])=><div key={label} className="rounded-xl bg-[#f7f7f5] p-4"><p className="text-[11px] text-[#888]">{label}</p><p className="mt-2 text-[25px] font-medium tracking-[-.04em] text-[#171717]">{value}</p></div>)}
            </div>
            <div className="px-4 pb-5 sm:px-7 sm:pb-7">
              <div className="mb-3 flex items-center justify-between"><p className="text-[12px] font-semibold text-[#333]">Recent ledger activity</p><span className="text-[10px] text-[#999]">Sample data</span></div>
              <div className="overflow-hidden rounded-xl border border-[#e9e9e5]">
                {[["UBL","BUY","Matched","12,400"],["HBL","SELL","Review","8,250"],["ENGRO","BUY","Matched","3,100"]].map(([ticker,action,status,amount])=><div key={ticker} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-[#ededeb] px-3 py-3 last:border-0 sm:px-4"><div className="flex items-center gap-3"><span className="flex size-8 items-center justify-center rounded-lg bg-[#ededeb] text-[10px] font-semibold text-[#333]">{ticker.slice(0,1)}</span><div><p className="text-[12px] font-semibold text-[#333]">{ticker}</p><p className="text-[10px] text-[#999]">{action} · Sample record</p></div></div><span className={`rounded-full px-2.5 py-1 text-[10px] ${status==="Review"?"bg-[#f5efe4] text-[#92703b]":"bg-[#eaf0e9] text-[#55745b]"}`}>{status}</span><span className="text-[12px] font-medium tabular-nums text-[#333]">{amount}</span></div>)}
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
            <div><Fingerprint size={19} className="mb-3 text-[#222]"/><h3 className="text-[14px] font-semibold text-[#222]">Traceable changes</h3><p className="mt-2 text-[13px] leading-6 text-[#777]">Review decisions and ledger updates retain their provenance for later inspection.</p></div>
          </div>
        </div>
      </section>

      <section id="coverage" className="psxl-section scroll-mt-16 px-6 pb-28 pt-12 sm:px-10">
        <div className="psxl-final-cta relative mx-auto max-w-[1120px] overflow-hidden rounded-[28px] px-6 py-16 text-center sm:px-12 sm:py-20">
          <div className="relative z-10 mx-auto max-w-xl">
            <p className="psxl-eyebrow">Start with your records</p>
            <h2 className="psxl-heading">Make every trade easier to explain.</h2>
            <p className="mx-auto mt-4 max-w-md text-[14px] leading-7 text-[#777]">Bring your broker records into one place and see what reconciles, what needs review and what is ready to post.</p>
            <Link to="/signup" className="psxl-pill mt-8">Create your workspace <ArrowRight size={15}/></Link>
          </div>
        </div>
      </section>

      <footer className="psxl-section px-6 pb-9 pt-4 sm:px-10">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-5 border-t border-[#e8e8e4] pt-7 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" aria-label="PSXL home" className="flex items-center"><LogoIcon size={28}/></Link>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-[#777]"><Link to="/how-it-works">How it works</Link><Link to="/pricing">Pricing</Link><Link to="/security">Security</Link><Link to="/signin">Sign in</Link></div>
          <p className="text-[11px] text-[#999]">© {new Date().getFullYear()} {BRAND_NAME}. Not tax or legal advice.</p>
        </div>
      </footer>
    </main>
  );
}
