import { createFileRoute, Navigate, Outlet, useRouterState } from "@tanstack/react-router";

export const Route = createFileRoute("/app/operations")({
  component: OperationsRoute,
});

export function OperationsRoute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  // Keep the legacy operations landing URL useful while preserving the
  // nested per-agent workspace route.
  if (pathname === "/app/operations" || pathname === "/app/operations/") {
    return <Navigate to="/app/agent" replace />;
  }

  return <Outlet />;
}
