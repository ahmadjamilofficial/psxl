import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { brandText } from "@/lib/brand";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: brandText("Terms of Use | {{brand}}") },
      {
        name: "description",
        content:
          "Terms governing access to PSXL, its financial recordkeeping tools, public content and software features.",
      },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <PageShell
      eyebrow="Legal · Terms"
      title="Terms of Use"
      sub="Please read these terms before using the PSXL website or software."
    >
      <article className="mx-auto max-w-3xl space-y-7 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
        <p><strong style={{ color: "var(--color-text)" }}>Last updated: December 23, 2026.</strong></p>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>The service</h2>
          <p>
            PSXL provides software for organising financial records, importing
            supported statements, reviewing portfolio information, reconciling
            records and preparing exports. Public pages may also contain
            educational articles, market commentary and illustrative tools.
            Features, supported formats and availability may change.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>No financial, tax or legal advice</h2>
          <p>
            PSXL is a software and information service, not a broker, investment
            adviser, tax adviser, accountant or law firm. Website content,
            calculations, estimates, AI-generated outputs and reports are for
            general informational and recordkeeping purposes. They are not
            personalised recommendations, official tax assessments or guarantees
            of accuracy, returns or future results.
          </p>
          <p>
            You are responsible for checking inputs and outputs against original
            documents, official sources and the rules applicable to your
            circumstances. Obtain qualified professional advice before making
            financial, tax or legal decisions.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Accounts and user information</h2>
          <p>
            Provide accurate information, protect your credentials and promptly
            report suspected unauthorised access. You must have the right to
            provide any documents or data you upload. Do not upload another
            person's confidential information without proper authority.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Acceptable use</h2>
          <p>
            Do not misuse the service, attempt unauthorised access, interfere
            with its operation, submit malicious files, infringe another
            person's rights or use PSXL in violation of applicable law. Do not
            treat illustrative demo data as live market data or actual account
            performance.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Independent service</h2>
          <p>
            PSXL is independent and is not affiliated with, endorsed by or
            operated by the Pakistan Stock Exchange, NCCPL, any broker or a
            government agency. Names and marks belonging to third parties remain
            the property of their respective owners.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Availability and changes</h2>
          <p>
            We work to keep PSXL available and useful, but do not guarantee
            uninterrupted access or that every feature will remain available.
            We may update the service and these terms. The latest version will
            be published on this page.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Contact</h2>
          <p>
            Questions about these terms can be sent through the
            <Link to="/contact" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}> PSXL contact page</Link>.
            For information about personal data, read the
            <Link to="/privacy" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}> Privacy Policy</Link>.
          </p>
        </section>
      </article>
    </PageShell>
  );
}
