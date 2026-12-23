import { createFileRoute, Link } from "@tanstack/react-router";
import { brandText } from "@/lib/brand";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: brandText("About {{brand}} — Independent Financial Software") },
      {
        name: "description",
        content:
          "Learn what PSXL does, who it is for, how its financial research is prepared, and how to contact the people responsible for the product.",
      },
      { property: "og:title", content: brandText("About {{brand}}") },
      {
        property: "og:description",
        content: "The product, principles and editorial approach behind PSXL.",
      },
    ],
  }),
  component: About,
});

const principles = [
  {
    title: "Traceable records",
    description:
      "Financial outputs should be inspectable. Keep source documents and transaction history available so users can review how a figure was produced.",
  },
  {
    title: "Deterministic calculations",
    description:
      "Where arithmetic and matching rules matter, software calculations should be explicit and testable rather than presented as unexplained model output.",
  },
  {
    title: "Clear limitations",
    description:
      "Market information, estimates and educational material have limits. PSXL does not promise returns or replace official records or professional advice.",
  },
];

function About() {
  return (
    <PageShell
      eyebrow="About PSXL"
      title="Financial records should be easier to understand and verify."
      sub="PSXL is an independently developed software product for organising financial records, reviewing market information and making the evidence behind calculations easier to inspect."
    >
      <div className="mx-auto max-w-4xl space-y-12">
        <section className="space-y-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>
            What PSXL does
          </h2>
          <p>
            PSXL brings transaction records, imported statements, portfolio views,
            reconciliation workflows and educational market resources into one
            software experience. Features and supported data sources can change as
            the product develops. The public demo uses illustrative data; it is not
            a live brokerage account or a representation of a user's actual results.
          </p>
          <p>
            PSXL is independent. It is not affiliated with, endorsed by or operated
            by the Pakistan Stock Exchange, NCCPL, a broker or a government agency.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Product principles</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {principles.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border p-5"
                style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}
              >
                <h3 className="text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-6" style={{ color: "var(--ink-2)" }}>
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>
            Editorial approach
          </h2>
          <p>
            The PSXL Journal publishes explainers and commentary about financial
            markets, Pakistan's economy, technology and business. Articles identify
            their authoring desk, publication and update dates, and sources where
            references are used. Readers should follow the linked primary sources
            for current rules, rates and official announcements.
          </p>
          <p>
            Market conditions and regulations can change. We aim to correct
            material errors when they are brought to our attention. A published
            article is not a substitute for independent research, investment
            advice, tax advice or legal advice.
          </p>
          <p>
            To suggest a correction, ask about an article or report a product issue,
            please use the <Link to="/contact" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>contact page</Link>.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>
            Contact and policies
          </h2>
          <p>
            Questions about the product, privacy or published material can be sent
            through our <Link to="/contact" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>contact page</Link>.
            Please also review the <Link to="/privacy" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>Privacy Policy</Link> and <Link to="/terms" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>Terms of Use</Link>.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
