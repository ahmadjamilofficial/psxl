import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { brandText } from "@/lib/brand";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: brandText("Privacy | {{brand}}") }, { name: "description", content: "How PSXL protects portfolio records and account data." }] }),
  component: Privacy,
});

function Privacy() {
  return <PageShell eyebrow="POLICIES" title="Privacy at PSXL" sub="Plain-language summary of how we handle your workspace."><div className="mx-auto max-w-3xl space-y-8" style={{ color: "var(--color-text)" }}><Link to="/" className="text-sm" style={{ color: "var(--color-accent)" }}>← Back to PSXL</Link>
    <section className="space-y-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}><p>PSXL stores the account, workspace, ledger, import, and report data you choose to provide so the product can calculate records and analytics for you. We do not sell portfolio data or use it to provide investment recommendations.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Access and security</h2><p>Workspace access is authenticated and scoped to your organisation. Exports are generated on request. Keep your login private and contact support if you notice unexpected access.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Deletion</h2><p>You may request deletion of your account and workspace data from support. We will verify the request, remove the workspace records, and explain any limited retention required for security or legal reasons.</p><h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>What PSXL is not</h2><p>PSXL is an independent record-keeping and analytics product. It is not affiliated with, endorsed by, or operated by the Pakistan Stock Exchange (PSX), and it does not provide investment, tax, or legal advice.</p></section>
  </div></PageShell>;
}
