import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";

const question =
  "What should I watch before the market opens? Which signals could point to an opportunity today?";

const answer = [
  "I reviewed the illustrative market data and recent price patterns.",
  "The sample data shows a shift in recent price momentum and a change in trading activity. These may be worth watching, but they do not confirm a future move.",
  "The model shows a range of possible outcomes over the next few sessions. Treat it as a scenario, not a promise: new information can change the outlook.",
];

export function ProductShowcase() {
  return (
    <section id="try-demo" className="psxl-section scroll-mt-16 px-6 py-24 sm:px-10 lg:py-28">
      <div className="mx-auto grid max-w-[1120px] items-center gap-12 lg:grid-cols-[.82fr_1.18fr] lg:gap-16">
        <div className="max-w-[440px]">
          <p className="psxl-eyebrow">See PSXL in action</p>
          <h2 className="psxl-heading">Know what to watch.<br />Before the market opens.</h2>
          <p className="mt-5 text-[14px] leading-7" style={{ color: "var(--psxl-muted)" }}>
            See how PSXL turns market data into early signals, forecast scenarios and a clearer view of what could happen next. Explore the read-only sample without creating an account.
          </p>
          <Link to="/demo" className="psxl-pill mt-8 inline-flex items-center">
            Try without login
          </Link>
          <p className="mt-4 text-[11px] leading-5" style={{ color: "var(--psxl-muted)" }}>
            Opens the read-only demo workspace with fictitious sample data.
          </p>
        </div>

        <div className="mx-auto w-full max-w-[620px]">
          <div
            className="overflow-hidden border"
            style={{
              borderColor: "var(--hairline)",
              background: "var(--surface)",
              boxShadow: "0 18px 55px rgba(0,0,0,.07)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-6 py-4"
              style={{ borderColor: "var(--hairline)" }}
            >
              <div>
                <p className="text-[13px] font-semibold tracking-[-.02em]" style={{ color: "var(--color-text)" }}>
                  PSXL
                </p>
                <p className="mt-1 text-[10px]" style={{ color: "var(--ink-3)" }}>
                  Sample conversation
                </p>
              </div>
              <span className="text-[9px] font-medium uppercase tracking-[.14em]" style={{ color: "var(--ink-3)" }}>
                Read only
              </span>
            </div>

            <div className="space-y-8 px-5 py-7 sm:px-8 sm:py-9">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.55 }}
                className="ml-auto max-w-[90%] px-4 py-3 text-[13px] leading-6 sm:text-[14px]"
                style={{
                  background: "var(--surface-2)",
                  color: "var(--color-text)",
                  border: "1px solid var(--hairline)",
                  borderRadius: "8px",
                }}
              >
                {question}
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.65, delay: 0.7 }}
                className="max-w-full"
              >
                <p className="mb-3 text-[12px] font-semibold tracking-[-.01em]" style={{ color: "var(--color-text)" }}>
                  PSXL
                </p>
                <div className="space-y-4 text-[13px] leading-[1.8] sm:text-[14px]" style={{ color: "var(--ink-2)" }}>
                  <p>{answer[0]}</p>
                  <p>{answer[1]}</p>
                  <div className="border-l-2 pl-4" style={{ borderColor: "var(--color-accent)" }}>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.12em]" style={{ color: "var(--ink-3)" }}>
                      Market signals
                    </p>
                    <p>{answer[2]}</p>
                  </div>
                </div>
                <p className="mt-5 border-t pt-3 text-[10px]" style={{ borderColor: "var(--hairline)", color: "var(--ink-3)" }}>
                  Illustrative response · Sample workspace · Fictitious records
                </p>
              </motion.div>
            </div>

            <div className="border-t px-5 py-4 sm:px-8" style={{ borderColor: "var(--hairline)" }}>
              <div
                className="border px-4 py-3 text-[12px]"
                style={{
                  borderColor: "var(--hairline)",
                  borderRadius: "8px",
                  color: "var(--ink-3)",
                  background: "var(--surface)",
                }}
              >
                Ask what could move next
              </div>
              <p className="mt-2 text-[9px]" style={{ color: "var(--ink-3)" }}>
                Preview only. Open the demo workspace to explore PSXL.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
