import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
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

      <div className="psxl-text-marquee overflow-hidden border-y py-4" style={{ borderColor: "var(--psxl-line)" }} aria-label="PSXL platform capabilities">
        <motion.div className="flex w-max items-center gap-10 whitespace-nowrap" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 34, ease: "linear", repeat: Infinity }}>
          {[0, 1].map((copy) => <div key={copy} className="flex items-center gap-10 pr-10">
            {["SOURCE-LINKED RECORDS", "DETERMINISTIC FIFO", "RECONCILIATION", "AUDITABLE CHANGES", "HUMAN APPROVAL"].map((label) => <span key={label} className="text-[10px] font-medium tracking-[.2em]" style={{ color: "var(--psxl-muted)" }}>{label}<span className="ml-10 opacity-40">/</span></span>)}
          </div>)}
        </motion.div>
      </div>

      <section id="platform" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-32">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-14 max-w-[620px] text-center">
            <p className="psxl-eyebrow">The platform</p>
            <h2 className="psxl-heading">Clarity from the first import to the final entry.</h2>
            <p className="mt-4 text-[14px] leading-7 text-[#777]">PSXL turns scattered broker records into a structured, reviewable and explainable financial ledger.</p>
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

      <section className="psxl-section overflow-hidden px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto max-w-[1120px]">
          <div className="grid gap-8 border-y py-10 sm:grid-cols-[.8fr_1.2fr] sm:gap-14 sm:py-14" style={{ borderColor: "var(--psxl-line)" }}>
            <div>
              <p className="psxl-eyebrow">Inside your workspace</p>
              <h2 className="psxl-heading">A ledger that tells you what changed — and why.</h2>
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
            <div><Fingerprint size={19} className="mb-3 text-[#222]"/><h3 className="text-[14px] font-semibold text-[#222]">Traceable changes</h3><p className="mt-2 text-[13px] leading-6 text-[#777]">Review decisions and ledger updates retain their provenance for later inspection.</p></div>
          </div>
        </div>
      </section>

      <section id="coverage" className="psxl-section scroll-mt-16 px-6 pb-28 pt-12 sm:px-10">
        <div className="psxl-final-cta relative mx-auto max-w-[1120px] overflow-hidden border-y px-6 py-16 text-center sm:px-12 sm:py-20" style={{ borderColor: "var(--psxl-line)" }}>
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
}<section className="psxl-hero relative min-h-[760px] h-[100svh] max-h-[1100px] overflow-hidden">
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

      <div className="psxl-text-marquee overflow-hidden border-y py-4" style={{ borderColor: "var(--psxl-line)" }} aria-label="PSXL platform capabilities">
        <motion.div className="flex w-max items-center gap-10 whitespace-nowrap" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 34, ease: "linear", repeat: Infinity }}>
          {[0, 1].map((copy) => <div key={copy} className="flex items-center gap-10 pr-10">
            {["SOURCE-LINKED RECORDS", "DETERMINISTIC FIFO", "RECONCILIATION", "AUDITABLE CHANGES", "HUMAN APPROVAL"].map((label) => <span key={label} className="text-[10px] font-medium tracking-[.2em]" style={{ color: "var(--psxl-muted)" }}>{label}<span className="ml-10 opacity-40">/</span></span>)}
          </div>)}
        </motion.div>
      </div>

      <section id="platform" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-32">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-14 max-w-[620px] text-center">
            <p className="psxl-eyebrow">The platform</p>
            <h2 className="psxl-heading">Clarity from the first import to the final entry.</h2>
            <p className="mt-4 text-[14px] leading-7 text-[#777]">PSXL turns scattered broker records into a structured, reviewable and explainable financial ledger.</p>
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

      <section className="psxl-section overflow-hidden px-6 py-24 sm:px-10 lg:py-28">
        <div className="mx-auto max-w-[1120px]">
          <div className="grid gap-8 border-y py-10 sm:grid-cols-[.8fr_1.2fr] sm:gap-14 sm:py-14" style={{ borderColor: "var(--psxl-line)" }}>
            <div>
              <p className="psxl-eyebrow">Inside your workspace</p>
              <h2 className="psxl-heading">A ledger that tells you what changed — and why.</h2>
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
            <div><Fingerprint size={19} className="mb-3 text-[#222]"/><h3 className="text-[14px] font-semibold text-[#222]">Traceable changes</h3><p className="mt-2 text-[13px] leading-6 text-[#777]">Review decisions and ledger updates retain their provenance for later inspection.</p></div>
          </div>
        </div>
      </section>

      <section id="coverage" className="psxl-section scroll-mt-16 px-6 pb-28 pt-12 sm:px-10">
        <div className="psxl-final-cta relative mx-auto max-w-[1120px] overflow-hidden border-y px-6 py-16 text-center sm:px-12 sm:py-20" style={{ borderColor: "var(--psxl-line)" }}>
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
