import { createFileRoute } from "@tanstack/react-router";
import { KeyRound, Lock, ScrollText, ServerCog, ShieldCheck } from "lucide-react";
import { Panel, Reveal, StatusPill } from "@/components/kit";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security, Data Handling & Auditability | PSXL" },
      { name: "description", content: "Understand PSXL's workspace access controls, data handling, audit history and the limits of its current security assurance. No independent security certification is claimed." },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: "Security, Data Handling & Auditability | PSXL" },
      { property: "og:description", content: "A transparent overview of PSXL's security architecture, controls and assurance status." },
    ],
    links: [{ rel: "canonical", href: "https://psxl.live/security" }],
  }),
  component: Security,
});

const pillars = [
  { icon: Lock, title: "Protected data transport and storage", desc: "PSXL relies on its hosting and database providers' transport and storage protections. Exact protocol, encryption and retention details depend on the configured service and plan; contact PSXL for the current deployment-specific details." },
  { icon: ShieldCheck, title: "Workspace access boundaries", desc: "Database row-level security and organisation membership are used to scope access to workspace records. Users should still review membership and role assignments before sharing sensitive financial documents." },
  { icon: ServerCog, title: "Server-side credentials", desc: "Provider credentials and privileged operations are intended to remain in server-side functions. Never share passwords, API keys or broker login credentials with support." },
  { icon: ScrollText, title: "Reviewable activity history", desc: "PSXL provides audit and activity views for supported operations. An application audit trail is not a substitute for an independent security audit or a guarantee that every external system event is captured." },
  { icon: KeyRound, title: "Role-aware operations", desc: "Workspace roles and permissions restrict supported actions. The effective access boundary also depends on the current database policies and integration configuration." },
  { icon: ShieldCheck, title: "Deterministic financial calculations", desc: "Supported ledger, FIFO and tax calculations are implemented in application code rather than delegated to a generative model. Users must verify tax-year rules, source records and unresolved exceptions before relying on an output." },
];

function Security() {
  return (
    <PageShell
      eyebrow="Security & transparency"
      title="Understand the controls. Verify the records."
      sub="PSXL is designed to keep financial records reviewable and workspace-scoped. This page describes product controls, not a third-party certification or independent security assessment."
    >
      <div className="grid gap-6 md:grid-cols-3">
        {pillars.map((p, i) => (
          <Reveal key={p.title} i={i % 3}>
            <Panel className="h-full">
              <p.icon size={22} strokeWidth={1.75} style={{ color: "var(--color-accent)" }} />
              <h3 className="mt-4 text-base font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>{p.desc}</p>
            </Panel>
          </Reveal>
        ))}
      </div>
      <Panel className="mt-14">
        <h3 className="text-lg font-semibold">What an audit trail does — and does not — prove</h3>
        <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
          Audit and activity records help users inspect supported changes and investigate discrepancies. They do not independently certify the correctness of imported broker data, guarantee that an external broker or market-data provider is available, or establish that a forecast is profitable. Keep original statements and official confirmations as the authoritative evidence for your account.
        </p>
      </Panel>
      <div className="mt-14 grid gap-6 md:grid-cols-2">
        <Panel>
          <h3 className="text-base font-semibold">Independent assurance status</h3>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatusPill tone="info">No SOC 2 certification claimed</StatusPill>
            <StatusPill tone="info">No independent penetration-test report published</StatusPill>
          </div>
          <p className="mt-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
            PSXL does not currently represent itself as independently audited or certified. Product security controls should not be confused with a completed external audit. Any future certification or assessment will be described with its scope, provider and status.
          </p>
        </Panel>
        <Panel>
          <h3 className="text-base font-semibold">Responsible disclosure</h3>
          <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
            If you identify a security or data-integrity concern, report the affected page or workflow, the approximate time and steps needed to reproduce it. Do not include passwords, API keys, account numbers or other private financial information.
          </p>
          <a className="mt-5 inline-flex text-sm font-semibold underline underline-offset-4" style={{ color: "var(--color-accent)" }} href="/contact">Contact PSXL about a security concern</a>
        </Panel>
      </div>
    </PageShell>
  );
}
