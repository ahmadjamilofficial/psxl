import { Link } from "@tanstack/react-router";
import { LogoIcon } from "@/components/brand/Logo";
import { BRAND_NAME } from "@/lib/brand";

const columns = [
  {
    title: "Platform",
    description: "Explore the tools that bring your financial records into one reliable workspace.",
    links: [
      [ "Platform overview", "/how-it-works", "A guided view of the PSXL workflow." ],
      [ "How it works", "/how-it-works", "Import, normalize, reconcile, review and post." ],
      [ "Try the demo", "/demo", "Explore a sample workspace without signing in." ],
      [ "Company directory", "/app/companies", "Browse listed companies and company-level information." ],
      [ "Market intelligence", "/app/market-intelligence", "Explore market-wide context and analytical views." ],
      [ "Market analysis", "/app/market-analysis", "Review market-level analytical summaries." ],
      [ "Market distribution", "/app/market-distribution", "Explore company and sector distribution." ],
      [ "Quantitative lab", "/app/quantitative-lab", "Explore quantitative research tools and experiments." ],
      [ "Portfolio workspace", "/app/overview", "Review holdings, performance and portfolio records." ],
      [ "Broker desk", "/app/broker-desk", "Work with broker accounts and imported statements." ],
    ],
  },
  {
    title: "Ledger & analytics",
    description: "Understand transactions, portfolio activity and the evidence behind every number.",
    links: [
      [ "Trade parser", "/app/parser", "Extract transactions from supported broker documents." ],
      [ "Activity ledger", "/app/activity", "Review transaction history and ledger activity." ],
      [ "Audit trail", "/app/audit-trail", "Inspect changes and their recorded provenance." ],
      [ "Review queue", "/app/review", "Inspect records waiting for human approval." ],
      [ "Source library", "/app/sources", "Review connected and imported source records." ],
      [ "Operations", "/app/operations", "Inspect operational workflows and agent activity." ],
      [ "Reconciliation", "/app/reconciliation", "Find unmatched records and transaction differences." ],
      [ "Predictions", "/app/predictions", "Review analytical estimates and model outputs." ],
      [ "Watchlists", "/app/watchlists", "Keep selected symbols together for monitoring." ],
      [ "Research", "/app/research", "Review research notes and analytical material." ],
      [ "Investor intelligence", "/app/investor-intelligence", "Explore investor-focused company context." ],
      [ "Financial world", "/app/financial-world", "Explore market distribution and sector context." ],
    ],
  },
  {
    title: "Tax & resources",
    description: "Practical guidance for reviewing records and preparing tax-related reconciliations.",
    links: [
      [ "PSX CGT calculator", "/tools/psx-capital-gains-tax-calculator", "Understand FIFO-based capital-gains calculations." ],
      [ "NCCPL certificate guide", "/guides/nccpl-annual-cgt-certificate-reconciliation", "Reconcile annual CGT certificates with source records." ],
      [ "Help centre", "/help", "Find answers about imports, records and product workflows." ],
      [ "News & changelog", "/news", "Read product updates and release notes." ],
      [ "Pricing", "/pricing", "Compare plans, limits and included capabilities." ],
      [ "Security", "/security", "Read about access controls and audit architecture." ],
      [ "About PSXL", "/about", "Learn about the product and its purpose." ],
    ],
  },
  {
    title: "Account",
    description: "Manage access to your workspace and find help when you need it.",
    links: [
      [ "Create an account", "/signup", "Start a PSXL workspace." ],
      [ "Sign in", "/signin", "Return to your existing workspace." ],
      [ "Forgot password", "/forgot-password", "Recover access to your account." ],
      [ "Contact support", "/contact", "Reach the team about product or account questions." ],
      [ "Billing", "/app/billing", "Review subscription and billing information." ],
      [ "Settings", "/app/settings", "Manage workspace preferences and account settings." ],
      [ "AI assistant", "/app/chat", "Work with the PSXL assistant on supported tasks." ],
    ],
  },
  {
    title: "Company & policies",
    description: "Product ownership, contact details and the policies that govern PSXL.",
    links: [
      [ "Contact", "/contact", "Get in touch about support, sales or product questions." ],
      [ "Privacy", "/privacy", "Read how account and workspace data is handled." ],
      [ "Editorial standards", "/editorial-policy", "Read how research, sources and corrections are handled." ],
      [ "Terms of use", "/terms", "Review the terms for using PSXL." ],
      [ "Responsible use", "/terms", "Understand appropriate use of the platform." ],
      [ "Security posture", "/security", "Review security practices and disclosure information." ],
      [ "Product updates", "/news", "Follow improvements and platform announcements." ],
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="psxl-section relative flex min-h-[100svh] flex-col justify-between overflow-hidden px-6 pb-8 pt-16 sm:px-10 sm:pt-20 lg:px-12" style={{ background: "var(--color-login-bg)", borderTop: "1px solid var(--psxl-line)" }}>
      <div className="mx-auto w-full max-w-[1240px]">
        <div className="grid gap-12 border-b pb-14 lg:grid-cols-[1.15fr_2.85fr]" style={{ borderColor: "var(--psxl-line)" }}>
          <div className="max-w-sm">
            <Link to="/" aria-label="PSXL home" className="inline-flex items-center"><LogoIcon size={34} /></Link>
            <p className="mt-6 text-[clamp(1.8rem,3vw,3rem)] font-medium leading-[1.08] tracking-[-.055em]">Your records.<br />Reconciled with evidence.</p>
            <p className="mt-5 max-w-[300px] text-sm leading-6" style={{ color: "var(--psxl-muted)" }}>A financial operations workspace for transaction records, broker reconciliation, portfolio analysis and traceable FIFO calculations.</p>
            <Link to="/signup" className="psxl-pill mt-7 inline-flex text-[12px]">Create your workspace <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-5">
            {columns.map((column) => (
              <div key={column.title}>
                <h2 className="text-[11px] font-semibold uppercase tracking-[.18em]">{column.title}</h2>
                <p className="mt-3 min-h-[54px] text-[11px] leading-5" style={{ color: "var(--psxl-muted)" }}>{column.description}</p>
                <ul className="mt-5 space-y-3">
                  {column.links.map(([label, to, description]) => (
                    <li key={label}>
                      <Link to={to as never} title={description} className="group block text-[12px] leading-5 transition-opacity hover:opacity-60">
                        <span>{label}</span>
                        <span className="mt-0.5 block text-[10px] leading-4" style={{ color: "var(--psxl-muted)" }}>{description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-8 py-10 md:grid-cols-3">
          <div><p className="text-[10px] font-semibold uppercase tracking-[.16em]">Built for clarity</p><p className="mt-2 max-w-[280px] text-[11px] leading-5" style={{ color: "var(--psxl-muted)" }}>Source-linked records, deterministic calculations and human-reviewed changes.</p></div>
          <div><p className="text-[10px] font-semibold uppercase tracking-[.16em]">Independent platform</p><p className="mt-2 max-w-[320px] text-[11px] leading-5" style={{ color: "var(--psxl-muted)" }}>PSXL is independent and is not affiliated with or endorsed by the Pakistan Stock Exchange or NCCPL.</p></div>
          <div><p className="text-[10px] font-semibold uppercase tracking-[.16em]">Need assistance?</p><p className="mt-2 text-[11px] leading-5" style={{ color: "var(--psxl-muted)" }}><a className="underline underline-offset-4" href="mailto:ahmadjamildhami@gmail.com">ahmadjamildhami@gmail.com</a><br /><a className="underline underline-offset-4" href="https://wa.me/923338188722" target="_blank" rel="noreferrer">WhatsApp support</a></p></div>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-3 border-t pt-6 text-[10px] sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--psxl-line)", color: "var(--psxl-muted)" }}>
        <span>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</span>
        <span>PSXL provides record-keeping and analytical tools, not investment, tax or legal advice.</span>
        <span>Established by <a href="https://zehanxtech.vercel.app" target="_blank" rel="noreferrer" className="underline underline-offset-4">ZehanX Technologies</a>.</span>
      </div>
    </footer>
  );
}
