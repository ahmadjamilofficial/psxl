import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { brandText } from "@/lib/brand";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: brandText("Privacy Policy | {{brand}}") },
      {
        name: "description",
        content:
          "Read how PSXL handles account and workspace information, cookies, analytics, advertising and privacy requests.",
      },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <PageShell
      eyebrow="Legal · Privacy"
      title="Privacy Policy"
      sub="This policy explains what information PSXL handles and how it is used."
    >
      <article className="mx-auto max-w-3xl space-y-8 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
        <p><strong style={{ color: "var(--color-text)" }}>Last updated: December 23, 2026.</strong></p>
        <p>
          This policy applies to the PSXL website, public journal, demo and
          authenticated software workspace at psxl.live. It describes the
          information processed when you visit the site or choose to use its
          features.
        </p>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Information we process</h2>
          <p>
            Depending on the features you use, PSXL may process account details
            such as your email address and profile information; workspace content
            such as transactions, portfolio records, uploaded statements, notes and
            exports; and support messages that you send to us.
          </p>
          <p>
            Like most websites, our hosting, security and analytics services may
            receive technical information such as IP address, browser and device
            details, requested pages, referring pages, timestamps and diagnostic
            events. Do not upload financial or personal information unless you are
            authorised to share it.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>How information is used</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>To provide account access, save workspace records and deliver requested product features.</li>
            <li>To import, organise, reconcile and display information that you choose to provide.</li>
            <li>To maintain site reliability, prevent abuse, diagnose errors and improve the service.</li>
            <li>To respond to support, privacy, correction and deletion requests.</li>
            <li>To measure public website usage and, where enabled, display advertising.</li>
          </ul>
          <p>
            PSXL does not sell users' private portfolio or ledger records. Data may
            be processed by service providers that support hosting, authentication,
            storage, analytics, AI-enabled features and advertising. Those
            providers process information under their own terms and privacy
            disclosures.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Cookies, analytics and advertising</h2>
          <p>
            PSXL and its service providers may use cookies, local storage or
            similar technologies for essential site functions, security,
            preferences, analytics and advertising. You can manage cookies through
            your browser settings; disabling essential storage may affect sign-in
            or other features.
          </p>
          <p>
            PSXL may use Google AdSense to display advertisements on public
            content pages. Google and its advertising partners may use cookies or
            similar identifiers to serve, measure and personalise ads, subject to
            the choices and controls available in the relevant region. Google may
            use information about visits to this and other websites as described
            in its own privacy disclosures. PSXL does not provide private
            transaction or portfolio records to advertisers for ad targeting.
          </p>
          <p>
            You can review or change Google's advertising personalisation settings
            at <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>Google Ads Settings</a>.
            More information about Google's data practices is available in
            <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}> Google's advertising technologies disclosure</a>.
          </p>
          <p>
            For visitors in the European Economic Area, the United Kingdom and
            Switzerland, Google requires publishers serving personalised ads to
            use a Google-certified consent management platform integrated with
            the IAB Transparency and Consent Framework. The publisher must
            configure the appropriate consent message and choices in AdSense
            Privacy &amp; messaging before serving personalised ads in those
            regions. Visitors must be able to make and later change their
            applicable consent choices.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Service providers and external links</h2>
          <p>
            PSXL relies on third-party providers for some infrastructure and
            product functions. External links, including links to official
            financial or regulatory sources, lead to websites governed by their
            own privacy policies. Review those policies before providing
            information to another service.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Retention and deletion</h2>
          <p>
            Account and workspace information is retained while needed to provide
            the service. You may request account or workspace deletion by
            contacting PSXL. Some limited information may remain in backups,
            security logs or records where retention is reasonably required for
            security, dispute resolution or legal obligations; we limit access to
            that information and remove it under our retention processes.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Your choices and requests</h2>
          <p>
            You may contact us to request access to, correction of or deletion of
            personal information associated with your account, subject to
            applicable law and legitimate retention requirements. You can also
            manage browser cookies and use the advertising controls described
            above.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Children's privacy</h2>
          <p>
            PSXL is a general-purpose financial software service and is not
            designed for children under 13. We do not knowingly seek to collect
            personal information from children under 13. If you believe a child
            has provided personal information, contact us so we can review the
            request.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Contact</h2>
          <p>
            For privacy questions or requests, email
            <a href="mailto:ahmadjamildhami@gmail.com" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}> ahmadjamildhami@gmail.com</a>
            {" "}or use the <Link to="/contact" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>contact page</Link>.
          </p>
        </section>
      </article>
    </PageShell>
  );
}
