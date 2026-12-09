import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { brandText } from "@/lib/brand";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: brandText("Terms | {{brand}}") }, { name: "description", content: "Terms for using PSXL record-keeping and portfolio analytics." }] }),
  component: Terms,
});

function Terms() {
  return <PageShell eyebrow="POLICIES" title="Terms of use" sub="The boundaries that keep PSXL useful and trustworthy."><div className="mx-auto max-w-3xl space-y-8" style={{ color: "var(--color-text)" }}><Link to="/" className="text-sm" style={{ color: "var(--color-accent)" }}>← Back to PSXL</Link>
    <section className="space-y-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>The service</h2><p>PSXL provides tools for recording transactions, importing statements, reconciling records, calculating ledger-derived analytics, and preparing exports. You remain responsible for checking source data and deciding what to post.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>No advice or guarantee</h2><p>PSXL does not provide investment, tax, accounting, or legal advice. Calculations and reports are informational record-keeping outputs, not a guarantee of performance, tax treatment, or future returns. Consult a qualified professional for decisions that require one.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Your data and account</h2><p>Provide accurate information, protect your credentials, and do not upload data you are not authorised to use. You may request workspace deletion through support. PSXL is independent from and not affiliated with the Pakistan Stock Exchange (PSX).</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Support</h2><p>Questions, corrections, and deletion requests can be sent through the support and contact links available in the app.</p></section>
  </div></PageShell>;
}
