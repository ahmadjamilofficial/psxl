import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Calculator, FileCheck2, ShieldAlert } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { Panel } from "@/components/kit";

const faq = [
  {
    question: "How is PSX capital gains tax calculated in Pakistan?",
    answer:
      "For relevant listed securities, capital gains are computed under the applicable legal framework, including section 37A and the Eighth Schedule. The calculation depends on acquisition and disposal details, applicable rates and investor circumstances. Reconcile the result with the current NCCPL schedule and official certificate.",
  },
  {
    question: "Does FIFO affect PSX capital gains tax?",
    answer:
      "FIFO determines which acquisition lots are matched to a disposal in a lot-based calculation. It can produce a different result from using an average purchase price. Retain the original transaction history and reconcile the calculation with applicable NCCPL records and rules.",
  },
  {
    question: "Is the PSXL calculator an official NCCPL tax certificate?",
    answer:
      "No. PSXL is an independent ledger and reconciliation tool. It helps organise trades, identify discrepancies and produce traceable calculations, but its output is not an official NCCPL certificate or an FBR tax determination.",
  },
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "https://psxl.live/tools/psx-capital-gains-tax-calculator#software",
      name: "PSXL PSX Capital Gains Tax Calculator",
      url: "https://psxl.live/tools/psx-capital-gains-tax-calculator",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      description:
        "Educational PSX capital gains tax estimation and trade reconciliation with traceable FIFO lot matching, multi-broker statement ingestion and tax audit checks.",
      featureList: [
        "PSX capital gains tax estimation",
        "Traceable FIFO lot matching",
        "Multi-broker statement and CSV ingestion",
        "Confidence-scored trade parsing",
        "Missing-fee and discrepancy detection",
        "WHT and CGT audit checks",
      ],
      isAccessibleForFree: true,
    },
    {
      "@type": "FAQPage",
      "@id": "https://psxl.live/tools/psx-capital-gains-tax-calculator#faq",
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
        {faq.map((item) => (
          <Panel key={item.question}>
            <h3 className="font-semibold">{item.question}</h3>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>{item.answer}</p>
          </Panel>
        ))}
      </div>
    </section>
  );
}

function RateTable() {
  return (
    <div className="mt-5 overflow-x-auto rounded-xl border" style={{ borderColor: "var(--hairline)" }}>
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead style={{ background: "var(--color-login-bg)" }}>
          <tr>{["Acquisition period", "ATL", "Non-ATL"].map((v) => <th key={v} className="px-4 py-3 font-semibold">{v}</th>)}</tr>
        </thead>
        <tbody>
          {[
            ["Before 1 July 2013", "0%", "0%"],
            ["1 July 2013 – 30 June 2022", "12.5%", "25%"],
            ["1 July 2022 – 30 June 2024", "12.5% to 0%*", "25% to 0%*"],
            ["1 July 2024 – 30 June 2025", "15%", "30%"],
            ["1 July 2025 onwards", "15%", "30%"],
          ].map((row) => (
            <tr key={row[0]} className="border-t" style={{ borderColor: "var(--hairline)" }}>
              {row.map((v) => <td key={v} className="px-4 py-3">{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Route = createFileRoute("/tools/psx-capital-gains-tax-calculator")({
  head: () => ({
    meta: [
      { title: "PSX CGT Calculator Pakistan | FIFO Tax & Ledger Audit Tool" },
      { name: "description", content: "Estimate PSX capital gains tax in Pakistan using FIFO lot matching, acquisition-date rates and broker reconciliation. Audit trades with PSXL online." },
      { name: "keywords", content: "PSX CGT Calculator Pakistan, PSX capital gains tax calculator, Pakistan stock tax calculator, NCCPL CGT, FIFO tax calculator, PSX tax" },
      { property: "og:type", content: "article" },
      { property: "og:locale", content: "en_PK" },
      { property: "og:site_name", content: "PSXL" },
      { property: "og:title", content: "PSX CGT Calculator Pakistan | FIFO Tax & Trade Audit" },
      { property: "og:description", content: "Estimate PSX capital gains tax with acquisition-date rate categories, traceable FIFO and broker-record reconciliation." },
      { property: "og:url", content: "https://psxl.live/tools/psx-capital-gains-tax-calculator" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "PSX CGT Calculator Pakistan | PSXL" },
      { name: "twitter:description", content: "Traceable FIFO capital gains estimates and multi-broker trade reconciliation for PSX investors." },
    ],
    links: [{ rel: "canonical", href: "https://psxl.live/tools/psx-capital-gains-tax-calculator" }],
  }),
  component: CalculatorPage,
});

function CalculatorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <PageShell
        eyebrow="PSX tax tools · Educational calculator"
        title="PSX Capital Gains Tax Calculator Pakistan"
        sub="Estimate listed-share gains with acquisition-date categories, FIFO lot matching and a clear audit trail."
      >
        <article className="mx-auto max-w-4xl">
          <p className="text-base leading-8" style={{ color: "var(--ink-2)" }}>
            A PSX CGT calculator estimates capital gains tax on listed securities by matching sales against acquisition lots, applying the relevant acquisition-date tax category and accounting for investor status. PSXL adds traceable FIFO calculations, multi-broker reconciliation and withholding-tax checks so investors can compare their own records with NCCPL certificates and applicable FBR rules.
          </p>

          <Panel className="mt-7">
            <div className="flex items-start gap-3">
              <Calculator size={20} style={{ color: "var(--color-accent)" }} />
              <div>
                <h2 className="font-semibold">What this calculator is designed to estimate</h2>
                <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
                  Capital gains on relevant listed securities, using transaction dates, quantities, acquisition costs and the rate category applicable to the relevant tax year. The result is an educational estimate, not an official assessment.
                </p>
              </div>
            </div>
          </Panel>

          <h2 className="mt-12 text-xl font-semibold">How PSX capital gains tax is calculated</h2>
          <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
            At a basic level, capital gain is sale proceeds less the acquisition cost assigned to the quantity sold. For multiple purchases and sales, lot matching matters: FIFO consumes the oldest eligible acquisition lots first. The applicable tax treatment must then be checked against section 37A, section 100B, the Eighth Schedule and the relevant First Schedule rates of the Income Tax Ordinance, 2001.
          </p>
          <div className="my-5 rounded-xl border p-5 text-center" style={{ borderColor: "var(--hairline)", background: "var(--color-login-bg)" }}>
            <p className="font-mono text-lg font-semibold">Capital Gain = Sale Proceeds − Allocated Acquisition Cost</p>
          </div>

          <h2 className="mt-12 text-xl font-semibold">NCCPL published CGT schedule — Tax Year 2027</h2>
          <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
            The following is a summary of the NCCPL-published Tax Year 2027 rate categories. The 2022–2024 acquisition window uses a holding-period schedule. Do not treat this summary as a substitute for the full current NCCPL schedule or the enacted Ordinance.
          </p>
          <RateTable />
          <p className="mt-3 text-xs leading-6" style={{ color: "var(--ink-3)" }}>
            *For acquisitions from 1 July 2022 through 30 June 2024, the published schedule reduces the rate by holding period: more than 1–2 years, 12.5% ATL / 25% non-ATL; more than 2–3 years, 10% / 20%; more than 3–4 years, 7.5% / 15%; more than 4–5 years, 5% / 10%; more than 5–6 years, 2.5% / 5%; and more than 6 years, 0% / 0%.
          </p>
          <Panel className="mt-5">
            <div className="flex items-start gap-3">
              <ShieldAlert size={19} style={{ color: "var(--color-accent)" }} />
              <div>
                <h3 className="font-semibold">Rate and non-ATL qualification</h3>
                <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
                  These are published NCCPL Tax Year 2027 schedule figures, including 30% non-ATL for acquisitions from 1 July 2024 onwards. Do not replace them with an assumed normal-slab formula. Before using a rate for a real return, check the current NCCPL schedule, the enacted Income Tax Ordinance and any applicable FBR amendment, including how any statutory slab, floor or final-tax provisions interact. This page does not resolve an unverified interaction.
                </p>
              </div>
            </div>
          </Panel>

          <h2 className="mt-12 text-xl font-semibold">Worked FIFO example in PKR</h2>
          <p className="mt-2 text-sm" style={{ color: "var(--ink-3)" }}>Illustrative only. Broker fee schedules, commissions, taxes on charges, corporate actions and other adjustments are excluded.</p>
          <h3 className="mt-6 font-semibold">1. Purchase lots</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-b" style={{ borderColor: "var(--hairline)" }}>{["Lot", "Date", "Shares", "Price", "Cost"].map((v) => <th key={v} className="py-3 pr-4">{v}</th>)}</tr></thead>
              <tbody>
                {[["Lot 1", "15 Mar 2023", "500", "PKR 90", "PKR 45,000"], ["Lot 2", "10 Sep 2025", "500", "PKR 170", "PKR 85,000"]].map((r) => <tr key={r[0]} className="border-b" style={{ borderColor: "var(--hairline)" }}>{r.map((v) => <td key={v} className="py-3 pr-4">{v}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          <h3 className="mt-7 font-semibold">2. Sale</h3>
          <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>On 20 November 2026, the investor sells 600 shares at PKR 210 each. Sale proceeds are 600 × 210 = PKR 126,000.</p>
          <h3 className="mt-7 font-semibold">3. FIFO matching</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead><tr className="border-b" style={{ borderColor: "var(--hairline)" }}>{["Matched lot", "Qty", "Cost/share", "Allocated cost", "Proceeds", "Gain"].map((v) => <th key={v} className="py-3 pr-3">{v}</th>)}</tr></thead>
              <tbody>
                {[
                  ["Lot 1", "500", "90", "45,000", "105,000", "60,000"],
                  ["Lot 2", "100", "170", "17,000", "21,000", "4,000"],
                  ["Total", "600", "—", "62,000", "126,000", "64,000"],
                ].map((r) => <tr key={r[0]} className="border-b" style={{ borderColor: "var(--hairline)" }}>{r.map((v) => <td key={v} className="py-3 pr-3">{v}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm leading-7" style={{ color: "var(--ink-2)" }}>FIFO gain = PKR 126,000 − PKR 62,000 = <strong>PKR 64,000</strong>.</p>
          <h3 className="mt-7 font-semibold">4. Illustrative ATL tax arithmetic</h3>
          <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Assuming the example's applicable categories are 7.5% for Lot 1 and 15% for Lot 2: PKR 60,000 × 7.5% = PKR 4,500; PKR 4,000 × 15% = PKR 600. Illustrative total: <strong>PKR 5,100</strong>. This arithmetic is not a determination that those rates apply to a particular investor.</p>
          <h3 className="mt-7 font-semibold">5. Why average cost can differ</h3>
          <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>The weighted average of the two purchase lots is PKR 130 per share. Applying it to 600 shares gives PKR 78,000 cost and PKR 48,000 gain. The lot-level FIFO illustration instead gives PKR 62,000 cost and PKR 64,000 gain. This is why original acquisition records matter.</p>

          <h2 className="mt-12 text-xl font-semibold">Section 236Z: bonus-share withholding</h2>
          <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>The published Tax Year 2027 FBR withholding-rate material lists Section 236Z bonus-share rates of 10% for ATL investors and 20% for non-ATL investors. For listed companies, the statutory valuation framework refers to the day-end price on the first day of closure of books. Check the enacted provision and current rate card for the transaction date.</p>
          <Panel className="mt-4">
            <h3 className="font-semibold">Do not assume a new acquisition cost</h3>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>This page does not assume that the market value used for Section 236Z withholding becomes the acquisition cost for a later sale. Cost-basis treatment of bonus shares requires separate verification against the enacted law and applicable NCCPL rules. Keep bonus-share withholding entries distinct from ordinary purchase lots until that treatment is established.</p>
          </Panel>

          <h2 className="mt-12 text-xl font-semibold">Dividend withholding is separate from CGT</h2>
          <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Dividend withholding is governed separately, including under section 150 and the relevant First Schedule provisions. The published rate material includes a general baseline of 15% ATL / 30% non-ATL for applicable ordinary dividend cases, with special categories such as qualifying IPP pass-through dividends (7.5% / 15%) and certain companies with no tax payable due to specified exemptions, carried-forward business losses or tax credits (25% / 50%). These are scoped categories, not universal rates for every listed-company dividend. Verify the exact statutory category and current rate card before relying on a figure.</p>

          <h2 className="mt-12 text-xl font-semibold">Why FIFO reconciliation matters</h2>
          <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Broker screens may show average cost, while a lot-level audit needs original purchases, sales, dates and quantities. A traceable match helps explain exactly which acquisition lots contributed to a disposal and where a broker statement or annual certificate differs from the reconstructed ledger.</p>

          <h2 className="mt-12 text-xl font-semibold">How PSXL helps audit PSX tax records</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              ["Multi-broker ingestion", "Bring supported broker statements, PDFs and CSV exports into one consolidated ledger."],
              ["Confidence-scored parsing", "Review extracted trade fields and confidence indicators before relying on them."],
              ["Missing-fee detection", "Surface possible missing commissions, charges, duplicate fills and inconsistent amounts."],
              ["Traceable FIFO", "Inspect the acquisition lots matched to each disposal, with source records attached."],
              ["WHT and CGT checks", "Compare tax-related entries with available broker records and NCCPL documentation."],
              ["Discrepancy reporting", "Investigate missing trades, quantity variances and unexplained differences."],
            ].map(([title, body]) => <Panel key={title}><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>{body}</p></Panel>)}
          </div>
          <Panel className="mt-7">
            <h3 className="font-semibold">Explore PSXL</h3>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-2)" }}>Organise broker records, reconcile transaction history and review explainable FIFO calculations in one workspace.</p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm font-medium">
              <a href="https://psxl.live/" className="inline-flex items-center gap-2" style={{ color: "var(--color-accent)" }}>Open PSXL <ArrowRight size={15} /></a>
              <Link to="/guides/nccpl-annual-cgt-certificate-reconciliation" className="inline-flex items-center gap-2" style={{ color: "var(--color-accent)" }}>NCCPL certificate reconciliation guide <ArrowRight size={15} /></Link>
            </div>
          </Panel>

          <section className="mt-12">
            <h2 className="text-xl font-semibold">Official references and verification</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7" style={{ color: "var(--ink-2)" }}>
              <li><a className="underline" href="https://www.nccpl.com.pk/cgt" target="_blank" rel="noreferrer">NCCPL — Capital Gain Tax and annual certificates</a></li>
              <li><a className="underline" href="https://www.fbr.gov.pk/" target="_blank" rel="noreferrer">FBR — Income Tax Ordinance, 2001 and amendments</a></li>
              <li><a className="underline" href="https://www.fbr.gov.pk/withholding-tax-rate-card/174298/174301" target="_blank" rel="noreferrer">FBR — Withholding tax rate cards</a></li>
            </ul>
            <p className="mt-4 text-xs leading-6" style={{ color: "var(--ink-3)" }}>Tax schedules can change. Before filing or making a tax decision, reconcile the applicable tax year, acquisition dates, investor status and statutory provisions with the enacted Ordinance, current FBR schedules and official NCCPL records. PSXL is audit tooling, not tax advice or an official tax certificate.</p>
          </section>

          <div className="mt-10 border-t pt-6" style={{ borderColor: "var(--hairline)" }}>
            <Link to="/guides/nccpl-annual-cgt-certificate-reconciliation" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--color-accent)" }}>Next: NCCPL Annual CGT Certificate Reconciliation <ArrowRight size={16} /></Link>
          </div>
          <FaqList />
        </article>
      </PageShell>
    </>
  );
}
