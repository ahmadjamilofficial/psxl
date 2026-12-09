import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileCheck2, SearchCheck, ShieldAlert } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { Panel } from "@/components/kit";

const faq = [
  {
    question: "What is an NCCPL Annual CGT Certificate?",
    answer:
      "It is an annual statement issued through NCCPL's capital gains tax framework showing the relevant gains, losses and tax information reported for the investor's listed-securities transactions. Use the certificate issued for the relevant tax year and reconcile it with the underlying broker and transaction records.",
  },
  {
    question: "Why might my ledger differ from the NCCPL certificate?",
    answer:
      "Differences can arise from missing or duplicated trades, broker transfers, incorrect dates or quantities, corporate actions, fees, investor-status differences, tax-rate categories or incomplete source records. Identify the exact transaction or adjustment before changing a ledger balance.",
  },
  {
    question: "Can PSXL replace the official NCCPL certificate?",
    answer:
      "No. PSXL helps reconstruct and audit transaction history, trace FIFO lots and identify variances. The official NCCPL certificate and applicable enacted tax rules remain the references to reconcile against.",
  },
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      "@id": "https://psxl.live/guides/nccpl-annual-cgt-certificate-reconciliation#article",
      headline: "NCCPL Annual CGT Certificate Reconciliation: A PSX Investor Guide",
      description:
        "A practical guide to reconciling an NCCPL annual capital gains tax certificate with broker statements, transaction ledgers and traceable FIFO records.",
      mainEntityOfPage: "https://psxl.live/guides/nccpl-annual-cgt-certificate-reconciliation",
      author: { "@type": "Organization", name: "PSXL", url: "https://psxl.live/" },
      publisher: { "@type": "Organization", name: "PSXL", url: "https://psxl.live/" },
      about: ["NCCPL", "Pakistan Stock Exchange", "Capital gains tax", "FIFO reconciliation"],
      inLanguage: "en-PK",
      datePublished: "2026-12-09",
      dateModified: "2026-12-09",
    },
    {
      "@type": "FAQPage",
      "@id": "https://psxl.live/guides/nccpl-annual-cgt-certificate-reconciliation#faq",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ],
};

function FaqList() {
  return (
    <section className="mt-14" aria-labelledby="faq-heading">
      <h2 id="faq-heading" className="text-xl font-semibold">Frequently asked questions</h2>
      <div className="mt-5 grid gap-4">
        {faq.map((item) => <Panel key={item.question}><h3 className="font-semibold">{item.question}</h3><p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>{item.answer}</p></Panel>)}
      </div>
    </section>
  );
}

export const Route = createFileRoute("/guides/nccpl-annual-cgt-certificate-reconciliation")({
  head: () => ({
    meta: [
      { title: "NCCPL Annual CGT Certificate Reconciliation Guide | PSXL" },
      { name: "description", content: "Learn how to reconcile an NCCPL annual CGT certificate with broker statements, FIFO lots and tax deductions. Find missing trades and fee differences using PSXL." },
      { name: "keywords", content: "NCCPL Annual CGT Certificate Reconciliation, NCCPL CGT certificate, PSX capital gains tax, FIFO reconciliation, broker statement audit" },
      { property: "og:type", content: "article" },
      { property: "og:locale", content: "en_PK" },
      { property: "og:site_name", content: "PSXL" },
      { property: "og:title", content: "NCCPL Annual CGT Certificate Reconciliation" },
      { property: "og:description", content: "A step-by-step PSX investor workflow for matching NCCPL annual CGT figures to broker statements and traceable FIFO lots." },
      { property: "og:url", content: "https://psxl.live/guides/nccpl-annual-cgt-certificate-reconciliation" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "NCCPL Annual CGT Certificate Reconciliation | PSXL" },
      { name: "twitter:description", content: "Reconcile NCCPL certificate figures against broker records, FIFO lots and tax deductions." },
    ],
    links: [{ rel: "canonical", href: "https://psxl.live/guides/nccpl-annual-cgt-certificate-reconciliation" }],
  }),
  component: ReconciliationGuide,
});

function ReconciliationGuide() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <PageShell
        eyebrow="PSX tax guides · Certificate audit"
        title="NCCPL Annual CGT Certificate Reconciliation"
        sub="A practical workflow for checking annual NCCPL capital-gains figures against your broker statements and transaction ledger."
      >
        <article className="mx-auto max-w-4xl">
          <p className="text-base leading-8" style={{ color: "var(--ink-2)" }}>
            Reconcile an NCCPL Annual CGT Certificate by comparing its reported gains, losses and tax deductions with the underlying broker statements, trade confirmations and acquisition lots for the same tax year. Start with complete source records, rebuild disposals using traceable FIFO, isolate differences and verify every tax category against the current NCCPL schedule and enacted FBR law.
          </p>

          <Panel className="mt-7">
            <div className="flex items-start gap-3">
              <FileCheck2 size={20} style={{ color: "var(--color-accent)" }} />
              <div>
                <h2 className="font-semibold">The objective: explain every material variance</h2>
                <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
                  The certificate is an important official reconciliation reference. Your broker statements and transaction history provide the evidence needed to understand how the underlying trades, fees, transfers and corporate actions contribute to the reported figures.
                </p>
              </div>
            </div>
          </Panel>

          <h2 className="mt-12 text-xl font-semibold">What to collect before reconciliation</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              ["NCCPL annual CGT certificate", "Use the official certificate for the correct tax year and investor identity."],
              ["All broker statements", "Collect annual statements, contract notes, trade confirmations and cash ledgers from every broker."],
              ["Opening holdings and prior lots", "Retain acquisition dates, quantities, prices and transfer history, including opening positions."],
              ["Charges and withholding records", "Collect commissions, applicable charges, dividend and bonus-share withholding records, and tax deductions."],
              ["Corporate-action evidence", "Keep bonus, rights, split, consolidation and other adjustment records separate until their tax treatment is verified."],
              ["Investor status and tax-year rules", "Record the relevant ATL status and the tax-year-specific NCCPL/FBR schedule used for review."],
            ].map(([title, body]) => <Panel key={title}><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>{body}</p></Panel>)}
          </div>

          <h2 className="mt-12 text-xl font-semibold">A six-step NCCPL certificate reconciliation workflow</h2>
          <ol className="mt-5 space-y-4">
            {[
              ["1. Confirm the reporting period", "Match the certificate tax year, investor details and broker account coverage. List any account opened, closed or transferred during the year."],
              ["2. Build a complete transaction ledger", "Combine purchases, sales, transfers and relevant adjustments from every broker. Preserve each source document and its original transaction reference."],
              ["3. Validate extracted records", "Check ticker, trade date, side, quantity, price, gross amount and fees. Review low-confidence parsed fields against the original statement rather than silently accepting them."],
              ["4. Reconstruct FIFO disposals", "Match each sale against eligible acquisition lots in chronological order, preserving the lot-level cost allocation and any unresolved corporate-action treatment."],
              ["5. Compare certificate totals", "Compare the reconstructed proceeds, gains/losses and tax-related totals with the corresponding certificate fields. Keep unexplained variances visible."],
              ["6. Resolve, document and retain", "Trace each difference to a missing trade, duplicate, fee, transfer, date, quantity, status or rate issue. Keep the evidence and correction history together."],
            ].map(([title, body]) => <li key={title}><Panel><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>{body}</p></Panel></li>)}
          </ol>

          <h2 className="mt-12 text-xl font-semibold">Worked PKR FIFO example</h2>
          <p className="mt-2 text-sm" style={{ color: "var(--ink-3)" }}>Illustrative reconstruction only. It does not reproduce an actual NCCPL certificate and excludes broker fee schedules, commissions, taxes on charges and unverified adjustments.</p>
          <h3 className="mt-6 font-semibold">1. Reconstruct the purchase history</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-b" style={{ borderColor: "var(--hairline)" }}>{["Lot", "Acquisition date", "Quantity", "Price/share", "Cost"].map((v) => <th key={v} className="py-3 pr-4">{v}</th>)}</tr></thead>
              <tbody>{[["Lot 1", "15 Mar 2023", "500", "PKR 90", "PKR 45,000"], ["Lot 2", "10 Sep 2025", "500", "PKR 170", "PKR 85,000"]].map((r) => <tr key={r[0]} className="border-b" style={{ borderColor: "var(--hairline)" }}>{r.map((v) => <td key={v} className="py-3 pr-4">{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <h3 className="mt-7 font-semibold">2. Record the disposal</h3>
          <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Assume 600 shares are sold on 20 November 2026 at PKR 210 per share. Gross proceeds are PKR 126,000.</p>
          <h3 className="mt-7 font-semibold">3. Match the oldest lots first</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead><tr className="border-b" style={{ borderColor: "var(--hairline)" }}>{["FIFO allocation", "Qty", "Allocated cost", "Proceeds", "Gain"].map((v) => <th key={v} className="py-3 pr-4">{v}</th>)}</tr></thead>
              <tbody>{[["500 × PKR 90", "500", "PKR 45,000", "PKR 105,000", "PKR 60,000"], ["100 × PKR 170", "100", "PKR 17,000", "PKR 21,000", "PKR 4,000"], ["Total", "600", "PKR 62,000", "PKR 126,000", "PKR 64,000"]].map((r) => <tr key={r[0]} className="border-b" style={{ borderColor: "var(--hairline)" }}>{r.map((v) => <td key={v} className="py-3 pr-4">{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="mt-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Reconstructed gain: PKR 126,000 − PKR 62,000 = <strong>PKR 64,000</strong>.</p>
          <h3 className="mt-7 font-semibold">4. Illustrative tax comparison</h3>
          <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>If the applicable ATL categories for this illustration are 7.5% on the PKR 60,000 gain from Lot 1 and 15% on the PKR 4,000 gain from Lot 2, the arithmetic is PKR 4,500 + PKR 600 = <strong>PKR 5,100</strong>. This is not an NCCPL-reported figure or a tax liability determination; verify the actual acquisition-date category and current schedule.</p>

          <h2 className="mt-12 text-xl font-semibold">Common reasons the certificate and ledger differ</h2>
          <div className="mt-5 overflow-x-auto rounded-xl border" style={{ borderColor: "var(--hairline)" }}>
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead style={{ background: "var(--color-login-bg)" }}><tr>{["Potential variance", "What to inspect"].map((v) => <th key={v} className="px-4 py-3">{v}</th>)}</tr></thead>
              <tbody>
                {[
                  ["Missing purchase or sale", "Contract notes, broker trade book and source transaction references."],
                  ["Duplicate execution", "Order/fill identifiers, timestamps and repeated imported rows."],
                  ["Quantity mismatch", "Partial fills, transfers, reversals, splits and consolidated statements."],
                  ["Fee discrepancy", "Broker tariff, contract note charges and the fee fields included in each record."],
                  ["Different FIFO lot", "Opening lots, acquisition dates, prior disposals and transfer history."],
                  ["Tax-rate or status mismatch", "Tax year, acquisition category, ATL status and the applicable published NCCPL/FBR rules."],
                  ["Corporate-action treatment", "Bonus/rights/split evidence and the specific statutory/NCCPL cost-basis treatment."],
                ].map((r) => <tr key={r[0]} className="border-t" style={{ borderColor: "var(--hairline)" }}>{r.map((v) => <td key={v} className="px-4 py-3 align-top">{v}</td>)}</tr>)}
              </tbody>
            </table>
          </div>

          <h2 className="mt-12 text-xl font-semibold">Tax rules that need careful separation</h2>
          <Panel className="mt-5">
            <h3 className="font-semibold">NCCPL CGT schedule and non-ATL categories</h3>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Use the published NCCPL schedule for the relevant tax year as the starting point. For example, the published Tax Year 2027 schedule includes 30% non-ATL for acquisitions from 1 July 2024 onwards. Do not substitute an unverified normal-slab mechanism. Check the enacted Ordinance, current FBR schedules and NCCPL rules for any interaction with statutory slabs, floors or final-tax provisions.</p>
          </Panel>
          <Panel className="mt-4">
            <h3 className="font-semibold">Section 236Z bonus-share withholding</h3>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Published Tax Year 2027 FBR withholding material lists 10% for ATL and 20% for non-ATL investors. The applicable listed-company valuation framework and the precise transaction treatment should be checked against the enacted provision and current rate card. Do not assume the value used for withholding becomes the acquisition cost for a later sale; subsequent cost-basis treatment requires verification against enacted law and NCCPL rules.</p>
          </Panel>
          <Panel className="mt-4">
            <h3 className="font-semibold">Dividend withholding is not CGT</h3>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Dividend withholding is a separate regime. The published material includes ordinary-category baseline rates of 15% ATL / 30% non-ATL, with scoped special categories such as qualifying IPP pass-through dividends at 7.5% / 15% and certain companies with no tax payable due to specified exemptions, carried-forward losses or tax credits at 25% / 50%. Do not apply one flat rate to every listed-company dividend; verify the exact statutory category and current rate card.</p>
          </Panel>

          <h2 className="mt-12 text-xl font-semibold">How PSXL supports certificate reconciliation</h2>
          <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>PSXL helps consolidate broker records, inspect extracted data and compare reconstructed transactions with the figures in an annual certificate. The workflow is designed to make exceptions explainable rather than silently force totals to match.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              ["Multi-broker statement and CSV ingestion", "Bring supported broker files into a single reviewable transaction history."],
              ["Confidence-scored trade parsing", "Review uncertain fields against the source document before accepting them."],
              ["Missing-fee detection", "Flag possible absent commissions, charges and cash-ledger differences."],
              ["Traceable FIFO lot matching", "Follow each disposal back to the purchase lots and source evidence used."],
              ["WHT and CGT audit checks", "Compare available withholding entries and CGT categories with official records."],
              ["Discrepancy review", "Track unresolved differences without masking them with balancing entries."],
            ].map(([title, body]) => <Panel key={title}><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>{body}</p></Panel>)}
          </div>
          <Panel className="mt-7">
            <div className="flex items-start gap-3"><SearchCheck size={20} style={{ color: "var(--color-accent)" }} /><div><h3 className="font-semibold">Run a traceable ledger audit</h3><p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Use PSXL to bring together source statements, review parsed transactions and investigate certificate variances.</p><a href="https://psxl.live/" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--color-accent)" }}>Explore PSXL <ArrowRight size={15} /></a></div></div>
          </Panel>

          <section className="mt-12">
            <h2 className="text-xl font-semibold">Official references and verification</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
              <li><a className="underline" href="https://www.nccpl.com.pk/cgt" target="_blank" rel="noreferrer">NCCPL — Capital Gain Tax and annual certificates</a></li>
              <li><a className="underline" href="https://www.fbr.gov.pk/" target="_blank" rel="noreferrer">FBR — Income Tax Ordinance, 2001 and amendments</a></li>
              <li><a className="underline" href="https://www.fbr.gov.pk/withholding-tax-rate-card/174298/174301" target="_blank" rel="noreferrer">FBR — Withholding tax rate cards</a></li>
            </ul>
            <p className="mt-4 text-xs leading-6" style={{ color: "var(--ink-3)" }}>Use the certificate issued for the correct tax year and verify each variance against the enacted Ordinance, current FBR schedules and official NCCPL records. PSXL is reconciliation tooling; it does not replace an official certificate or tax determination.</p>
          </section>

          <div className="mt-10 border-t pt-6" style={{ borderColor: "var(--hairline)" }}>
            <Link to="/tools/psx-capital-gains-tax-calculator" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--color-accent)" }}>Related: PSX CGT Calculator Pakistan <ArrowRight size={16} /></Link>
          </div>
          <FaqList />
        </article>
      </PageShell>
    </>
  );
}
