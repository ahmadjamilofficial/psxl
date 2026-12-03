import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { BRAND_NAME, brandText } from "@/lib/brand";
import { LogoIcon } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "@/lib/theme-context";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Check, ChevronRight,
  CircleDot, FileCheck2, Fingerprint, GitMerge, Menu, ScanSearch, ShieldCheck,
  WalletCards, X,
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
  const { actualTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const isDark = actualTheme === "dark";
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/app/overview", replace: true });
  }, [session, loading, navigate]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  const primaryTo = !loading && session ? "/app/overview" : "/signup";
  const navItems = [
    ["Platform", "#platform"],
    ["Workflow", "#workflow"],
    ["Security", "#security"],
    ["Contact", "#contact"],
  ] as const;

  return (
    <main className="psxl-site">
      <section className="psxl-site-hero">
        <header className="psxl-site-header">
          <Link to="/" aria-label="PSXL home" className="psxl-site-mark"><LogoIcon size={34} /></Link>
          <nav aria-label="Main navigation" className="psxl-site-nav">
            {navItems.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <div className="psxl-site-actions">
            <ThemeToggle surface={false} className="text-[#171717] dark:text-white" />
            <Link to="/signin" className="psxl-text-link hidden sm:inline-flex">Sign in</Link>
            <Link to={primaryTo} className="psxl-button psxl-button-dark hidden sm:inline-flex">Open PSXL <ArrowUpRight size={14} /></Link>
            <button type="button" className="psxl-menu-trigger" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </header>

        <AnimatePresence>
          {menuOpen && (
            <motion.div className="psxl-mobile-menu" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>
              {navItems.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}<ArrowUpRight size={16} /></a>)}
              <Link to="/signin" onClick={() => setMenuOpen(false)}>Sign in</Link>
              <Link to={primaryTo} onClick={() => setMenuOpen(false)}>Open PSXL <ArrowUpRight size={16} /></Link>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="psxl-hero-grid">
          <div className="psxl-hero-copy">
            <motion.p className="psxl-kicker" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }}>
              <span className="psxl-live-dot" /> THE FINANCIAL WORKSPACE
            </motion.p>
            <div className="psxl-title-mask">
              <motion.h1 initial={reduceMotion ? false : { y: "105%" }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
                EVERY MARKET<span className="psxl-title-muted">.</span><br />ONE SOURCE<span className="psxl-title-muted">.</span>
              </motion.h1>
            </div>
            <motion.p className="psxl-hero-description" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.7 }}>
              A unified place for portfolios, broker records and financial operations — built to keep every number connected to its source.
            </motion.p>
            <motion.div className="psxl-hero-buttons" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34, duration: 0.7 }}>
              <Link to={primaryTo} className="psxl-button psxl-button-dark">Explore PSXL <ArrowUpRight size={15} /></Link>
              <a href="#workflow" className="psxl-button psxl-button-quiet">See the workflow <ArrowDown size={14} /></a>
            </motion.div>
            <div className="psxl-hero-meta"><span>BUILT FOR CLARITY</span><span>01 — 04 / PLATFORM</span></div>
          </div>

          <div className="psxl-hero-visual">
            <motion.div className="psxl-portrait-card" initial={reduceMotion ? false : { opacity: 0, y: 34, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1.1, delay: 0.12 }}>
              <img src={portrait} alt="Monochrome editorial portrait" />
              <div className="psxl-image-shade" />
              <div className="psxl-brand-plate"><span className="psxl-brand-glyph"><i /><i /></span><span>PSXL</span><span className="psxl-plate-menu"><i /><i /></span></div>
              <div className="psxl-photo-caption"><span>ONE WORKSPACE</span><span>GLOBAL / MULTI-CURRENCY</span></div>
            </motion.div>
            <motion.div className="psxl-industrial-card" initial={reduceMotion ? false : { opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.35 }}>
              <div className="psxl-industrial-image"><img src={industrial} alt="Abstract monochrome geometric editorial image" /></div>
              <div className="psxl-industrial-top"><span>PSXL / SYSTEM NOTE</span><span>01—04</span></div>
              <div className="psxl-industrial-bottom"><div><span>OUT NOW</span><strong>Financial clarity,<br />without the noise.</strong></div><span className="psxl-round-arrow"><ArrowUpRight size={18} /></span></div>
              <div className="psxl-progress"><span /></div>
            </motion.div>
            <div className="psxl-growth-pill"><span><Check size={12} /></span> TRACEABLE BY DESIGN</div>
          </div>
        </div>
        <div className="psxl-hero-bottom"><span>PSXL / EST. FOR EVERY MARKET</span><a href="#statement">SCROLL TO EXPLORE <ArrowDown size={12} /></a><span>PORTFOLIO · LEDGER · INTELLIGENCE</span></div>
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

      <section id="contact" className="psxl-contact-section">
        <div><p className="psxl-dark-kicker">YOUR NEXT STEP / 07</p><h2>Bring everything<br />into <span>focus.</span></h2></div>
        <div className="psxl-contact-copy"><p>Start with your records. Build a clearer view of your portfolio, accounts and financial activity in one workspace.</p><Link to={primaryTo} className="psxl-button psxl-button-light">Get started with PSXL <ArrowUpRight size={15} /></Link><Link to="/signin" className="psxl-contact-signin">Already have an account? Sign in <ArrowRight size={13} /></Link></div>
      </section>

      <footer className="psxl-site-footer"><Link to="/" aria-label="PSXL home"><LogoIcon size={29} tone="onDark" /></Link><span>EVERY MARKET. ONE SOURCE OF TRUTH.</span><div><a href="#platform">Platform</a><a href="#workflow">Workflow</a><a href="#security">Security</a><a href="#contact">Contact</a></div><small>© {new Date().getFullYear()} {BRAND_NAME}. Not tax or legal advice.</small></footer>
    </main>
  );
}
