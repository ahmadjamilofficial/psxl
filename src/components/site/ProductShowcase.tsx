import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, ArrowRight, Bot, CircleCheck, Sparkles } from "lucide-react";

const question = "Review my portfolio and ledger. Which positions explain most of this month's realised loss, and are any trades still unreconciled?";
const answer = [
  "I reviewed the sample portfolio and matched ledger entries.",
  "Three positions account for most of the illustrative realised loss: PPL, OGDC and HBL. The largest contribution comes from PPL.",
  "I also found 2 ledger entries awaiting reconciliation. Both need source-document review before they can be treated as verified.",
];

export function ProductShowcase() {
  return (
    <section id="try-demo" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-28">
      <div className="mx-auto grid max-w-[1120px] items-center gap-12 lg:grid-cols-[.82fr_1.18fr] lg:gap-16">
        <div className="max-w-[440px]">
          <p className="psxl-eyebrow">See PSXL in action</p>
          <h2 className="psxl-heading">Ask the difficult question.<br />Get a traceable answer.</h2>
          <p className="mt-5 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>
            Explore the original PSXL workspace without creating an account. Review your ledger, inspect portfolio activity and see how the product brings financial records together.
          </p>
          <Link to="/demo" className="psxl-pill mt-8 inline-flex items-center gap-2">
            Try without login <ArrowRight size={15} />
          </Link>
          <p className="mt-4 text-[11px] leading-5" style={{ color: "var(--psxl-muted)" }}>
            Opens the read-only demo workspace with fictitious sample data.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[620px]">
          <div className="absolute -inset-5 rounded-[28px] opacity-40 blur-2xl" style={{ background: "color-mix(in srgb, var(--color-accent) 12%, transparent)" }} />
          <div className="relative overflow-hidden rounded-2xl border shadow-[0_24px_70px_rgba(0,0,0,.10)]" style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}>
            <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--hairline)" }}>
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-xl" style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}><Bot size={18} /></div>
                <div>
                  <p className="text-[13px] font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>Ask PSXL</p>
                  <p className="mt-0.5 text-[10px]" style={{ color: "var(--ink-3)" }}>Financial workspace assistant</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-medium" style={{ borderColor: "var(--hairline)", color: "var(--ink-2)" }}><span className="size-1.5 rounded-full" style={{ background: "var(--ok)" }} /> PRODUCT PREVIEW</span>
            </div>

            <div className="space-y-5 px-5 py-6 sm:px-7 sm:py-7">
              <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 0.65 }} className="ml-auto max-w-[92%] rounded-2xl rounded-tr-md px-4 py-3.5 text-[12px] leading-6 sm:text-[13px]" style={{ background: "var(--surface-2)", color: "var(--color-text)", border: "1px solid var(--hairline)" }}>
                {question}
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 0.7, delay: 0.9 }} className="flex items-start gap-3">
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--accent-8)", color: "var(--color-accent)" }}><Sparkles size={14} /></div>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-[11px] font-semibold" style={{ color: "var(--color-text)" }}>PSXL analysis</p>
                  <p className="text-[12px] leading-6 sm:text-[13px]" style={{ color: "var(--ink-2)" }}>{answer[0]}</p>
                  <div className="rounded-xl border px-4 py-3.5" style={{ borderColor: "var(--hairline)", background: "var(--surface-2)" }}>
                    <p className="text-[10px] font-semibold uppercase tracking-[.12em]" style={{ color: "var(--ink-3)" }}>Realised loss · illustrative</p>
                    <p className="mt-2 text-[12px] leading-6 sm:text-[13px]" style={{ color: "var(--color-text)" }}>{answer[1]}</p>
                  </div>
                  <p className="text-[12px] leading-6 sm:text-[13px]" style={{ color: "var(--ink-2)" }}>{answer[2]}</p>
                  <div className="flex items-center gap-2 border-t pt-3 text-[10px]" style={{ borderColor: "var(--hairline)", color: "var(--ink-3)" }}>
                    <CircleCheck size={13} style={{ color: "var(--ok)" }} /> Evidence-led review · Sample workspace
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="border-t px-5 py-3.5 sm:px-7" style={{ borderColor: "var(--hairline)", background: "var(--surface-2)" }}>
              <div className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3" style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}>
                <span className="text-[11px]" style={{ color: "var(--ink-3)" }}>Ask about your portfolio or ledger…</span>
                <span className="flex size-7 items-center justify-center rounded-lg" style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}><ArrowUpRight size={14} /></span>
              </div>
              <p className="mt-2 text-center text-[9px]" style={{ color: "var(--ink-3)" }}>Illustrative conversation · Figures and records are fictitious</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
