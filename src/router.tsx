import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { handleStaleChunkError } from "./lib/reload-stale-chunk";
import { routeTree } from "./routeTree.gen";

function RouteLoadingComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4" role="status" aria-live="polite" aria-label="Loading page">
      <div className="flex w-full max-w-xs flex-col items-center gap-4">
        <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
        <div className="w-full space-y-2">
          <div className="mx-auto h-2 w-24 animate-pulse rounded-full bg-muted" />
          <div className="h-1.5 w-full animate-pulse rounded-full bg-muted/70" />
        </div>
        <span className="text-xs text-muted-foreground">Loading workspace…</span>
      </div>
    </div>
  );
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Collect inactive query data sooner during long-running sessions.
        gcTime: 2 * 60 * 1000,
        staleTime: 15 * 1000,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 30 * 1000,
    defaultPendingMs: 100,
    defaultPendingMinMs: 350,
    defaultPendingComponent: RouteLoadingComponent,
    defaultOnCatch: (error) => {
      handleStaleChunkError(error);
    },
  });

  return router;
};
