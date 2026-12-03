import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy public URL retained only as a compatibility redirect. The public experience now lives on the PSXL home page.
export const Route = createFileRoute("/help")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "workflow" });
  },
});
