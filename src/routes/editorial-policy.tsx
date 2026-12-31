import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";

export const Route = createFileRoute("/editorial-policy")({
  head: () => ({
    meta: [
      { title: "Editorial Standards & Corrections | PSXL" },
      {
        name: "description",
        content:
          "How PSXL prepares research, selects sources, handles AI-assisted tools, updates time-sensitive information and corrects published errors.",
      },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: "Editorial Standards & Corrections | PSXL" },
      {
        property: "og:description",
        content: "Our approach to evidence, attribution, updates and corrections.",
      },
    ],
    links: [{ rel: "canonical", href: "https://psxl.live/editorial-policy" }],
  }),
  component: EditorialPolicy,
});

function EditorialPolicy() {
  return (
    <PageShell
      eyebrow="Editorial standards"
      title="Evidence first. Clear limits. Visible corrections."
      sub="How the PSXL Journal approaches research, financial information, source attribution and updates."
    >
      <div className="mx-auto max-w-4xl space-y-10 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Who publishes the Journal?</h2>
          <p>PSXL Journal is an independent publication associated with the PSXL software project. “PSXL Research Desk” is an editorial byline used for articles prepared for the publication; it is not the name of a single individual journalist. PSXL is not affiliated with or endorsed by the Pakistan Stock Exchange, NCCPL, a broker, a regulator or a government agency.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Research and source standards</h2>
          <p>For factual, regulatory, tax and market claims, the preferred source is the institution responsible for the underlying data or rule: for example, FBR for tax publications, NCCPL for its CGT process, SBP for payment-system and monetary data, PSX for exchange disclosures, and the IMF or other named institutions for their own programme statements and forecasts.</p>
          <p>Secondary reporting can provide context, explain a development or point to primary documents. It should be attributed to the publisher and should not be presented as an official statement. Forecasts, estimates, reported plans and confirmed outcomes are different categories and should be labelled accordingly.</p>
          <p>Numbers should be accompanied by a period, unit and source where practical. Time-sensitive material should identify its relevant date or tax year. When a claim cannot be adequately supported, it should be qualified, narrowed or removed rather than presented as established fact.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>AI-assisted tools and human responsibility</h2>
          <p>Digital research and writing tools, including AI-assisted tools, may support parts of the research or drafting process. Generated text is not treated as evidence or as a substitute for a source. PSXL's publication standard is that factual claims, calculations, quotations and source details must be checked against the underlying material before publication. Where a result cannot be independently checked, it should be described as an attributed claim or omitted.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Updates and corrections</h2>
          <p>Articles may be updated when a law, rate, market figure, source or material fact changes, or when a reader identifies an error. Publication and update dates are shown on article pages. A correction should explain what is inaccurate and provide a reliable supporting source. Material changes should be reflected in the article rather than silently changing the meaning of a previously published claim.</p>
          <p>To report a possible error, include the article URL, the passage in question and a supporting source through the <Link to="/contact" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>contact page</Link>. Reports are reviewed on their merits; sending a correction does not guarantee a particular outcome or response time.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Forecast validation and performance claims</h2>
          <p>PSXL distinguishes a model-generated probability distribution from an observed market outcome. A forecast probability, median path or scenario range is not a verified trading edge, a return guarantee or evidence of profitability. Any performance claim should identify the model version, evaluation period, forecast horizon, universe, benchmark, transaction-cost assumptions and whether the test was genuinely out of sample.</p>
          <p>Historical fit and calibration do not prove that a model will remain reliable after a regime change. Users should inspect data timestamps, missing observations, corporate-action adjustments, model caveats and the sample size behind a reported metric. If a public, independently reproducible track record is not available, PSXL will not describe its forecasts as independently validated or audited.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Financial and regulatory information</h2>
          <p>Market commentary, tax explainers and financial technology articles are general educational material. They are not personalised investment, tax, accounting or legal advice, and they do not recommend that a reader buy or sell a security. Rules and rates can change; readers should check the current official publication and obtain qualified advice for decisions about their own circumstances.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold" style={{ color: "var(--color-text)" }}>Contact</h2>
          <p>For questions about an article, a source or a correction, use the <Link to="/contact" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>PSXL contact page</Link>. For information about personal data, see the <Link to="/privacy" className="underline underline-offset-4" style={{ color: "var(--color-accent)" }}>Privacy Policy</Link>.</p>
        </section>
      </div>
    </PageShell>
  );
}
