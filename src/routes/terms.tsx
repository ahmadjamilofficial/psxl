import { createFileRoute, Link } from "@tanstack/react-router";
import { brandText } from "@/lib/brand";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: brandText("Terms | {{brand}}") }, { name: "description", content: "Terms for using PSXL record-keeping and portfolio analytics." }] }),
  component: Terms,
});

function Terms() {
  return <main className="mx-auto max-w-3xl space-y-8 px-6 py-16" style={{ color: "var(--color-text)" }}>
    <div><Link to="/" className="text-sm" style={{ color: "var(--color-accent)" }}>← Back to PSXL</Link><h1 className="mt-6 text-4xl font-semibold" style={{ fontFamily: "var(--font-heading)" }}>Terms of use</h1><p className="mt-3 text-sm" style={{ color: "var(--ink-2)" }}>The boundaries that keep PSXL useful and trustworthy.</p></div>
    <section className="space-y-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>The service</h2><p>PSXL provides tools for recording transactions, importing statements, reconciling records, calculating ledger-derived analytics, and preparing exports. You remain responsible for checking source data and deciding what to post.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>No advice or guarantee</h2><p>PSXL does not provide investment, tax, accounting, or legal advice. Calculations and reports are informational record-keeping outputs, not a guarantee of performance, tax treatment, or future returns. Consult a qualified professional for decisions that require one.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Your data and account</h2><p>Provide accurate information, protect your credentials, and do not upload data you are not authorised to use. You may request workspace deletion through support. PSXL is independent from and not affiliated with the Pakistan Stock Exchange (PSX).</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Support</h2><p>Questions, corrections, and deletion requests can be sent through the support and contact links available in the app.</p></section>
  </main>;
}
