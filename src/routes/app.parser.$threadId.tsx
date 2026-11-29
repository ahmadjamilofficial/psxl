import { createFileRoute } from "@tanstack/react-router";
import { brandText } from "@/lib/brand";
import { ParserWorkspace } from "@/components/agent/ParserWorkspace";

export const Route = createFileRoute("/app/parser/$threadId")({
  head: () => ({
    meta: [
      { title: brandText("Ask PSXL | {{brand}}") },
      {
        name: "description",
        content: brandText("Review broker documents, reconcile trades, and approve ledger updates with the {{brand}} agent."),
      },
      { property: "og:title", content: brandText("Ask PSXL | {{brand}}") },
      {
        property: "og:description",
        content: "AI-assisted trade reconciliation with approval-gated ledger execution.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = Route.useParams();
  return <ParserWorkspace key={threadId} threadId={threadId} />;
}
