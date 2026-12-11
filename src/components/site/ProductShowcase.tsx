import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Activity, BookOpen, BriefcaseBusiness, ChartNoAxesCombined, FileCheck2, Landmark, ShieldCheck } from "lucide-react";

type DemoView = "overview" | "market" | "portfolio" | "ledger" | "reconciliation" | "predictions";

const views: { id: DemoView; label: string; icon: typeof Activity; description: string }[] = [
  { id: "overview", label: "Overview", icon: Activity, description: "The original PSXL workspace overview, with portfolio context and account-level signals." },
  { id: "market", label: "Market", icon: ChartNoAxesCombined, description: "Explore the real market terminal interface, company data and chart controls." },
  { id: "portfolio", label: "Portfolio", icon: BriefcaseBusiness, description: "See holdings, allocation and portfolio analytics in the actual product layout." },
  { id: "ledger", label: "Ledger", icon: BookOpen, description: "Inspect the transaction ledger with realistic sample trades and review states." },
  { id: "reconciliation", label: "Reconciliation", icon: FileCheck2, description: "Review sample exceptions and the reconciliation workflow." },
  { id: "predictions", label: "Predictions", icon: Landmark, description: "Explore the predictions workspace and its illustrative market scenarios." },
];

export function ProductShowcase() {
  const [view, setView] = useState<DemoView>("overview");

  return (
    <section id="product" className="psxl-section scroll-mt-16 px-5 py-24 sm:px-8 lg:py-32">
      <div className="mx-auto max-w-[1240px]">
        <div className="mx-auto mb-10 max-w-[720px] text-center">
          <p className="psxl-eyebrow">The actual PSXL workspace</p>
          <h2 className="psxl-heading">Not a mockup. The product itself.</h2>
          <p className="mt-4 text-[14px] leading-7 text-[#777]">Explore the original PSXL dashboard, using a dedicated read-only demo workspace populated with fictitious sample records. The interface, navigation and product screens are the same ones used inside PSXL.</p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#f8f8f6] shadow-[0_24px_90px_rgba(0,0,0,.12)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 bg-white px-4 py-3 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg border border-black/10 bg-[#f7f7f5] text-[#222]"><ShieldCheck size={16}/></div>
              <div>
                <p className="text-[11px] font-semibold tracking-[.12em] text-[#171717]">PSXL · LIVE PRODUCT PREVIEW</p>
                <p className="mt-0.5 text-[10px] text-[#777]">Original application interface · sample data · read-only</p>
              </div>
            </div>
            <Link to="/demo" className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-2 text-[10px] font-semibold text-[#222] transition hover:bg-[#f2f2ef]">Open full demo <ArrowUpRight size={12}/></Link>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-black/10 bg-white px-3 py-2 sm:px-4">
            {views.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-[11px] font-medium transition ${active ? "bg-[#171717] text-white" : "text-[#666] hover:bg-[#f1f1ee] hover:text-[#171717]"}`}
                >
                  <Icon size={14}/>{item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 bg-[#f7f7f5] px-4 py-2.5 sm:px-5">
            <p className="text-[11px] leading-5 text-[#555]">{views.find((item) => item.id === view)?.description}</p>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#687b5d]"><span className="size-1.5 rounded-full bg-[#829675]"/> Demo environment</span>
          </div>

          <div className="relative bg-[#f4f4f2]">
            <iframe
              key={view}
              src={`/demo?view=${view}`}
              title={`PSXL original product demo — ${view}`}
              loading="lazy"
              className="block h-[760px] w-full border-0 bg-white sm:h-[820px] lg:h-[900px]"
              allow="clipboard-read; clipboard-write"
              referrerPolicy="same-origin"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 bg-white px-4 py-3 sm:px-5">
            <p className="max-w-2xl text-[10px] leading-5 text-[#777]">All portfolio, transaction and account figures in this preview are fictitious. No customer account is connected, and demo changes are not saved.</p>
            <Link to="/demo" className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#171717] hover:underline">Explore the complete demo <ArrowUpRight size={13}/></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
