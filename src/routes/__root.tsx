import { brandText } from "@/lib/brand";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  useRouterState,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { handleStaleChunkError } from "@/lib/reload-stale-chunk";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";
import { Analytics } from "@vercel/analytics/react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  // During client-side tab navigation, route matching can briefly pass through
  // an unmatched state while the next route is being resolved. Avoid flashing
  // a hard 404 for that transient state; keep real 404s available after a short
  // grace period so genuinely invalid URLs still receive the proper message.
  const [showNotFound, setShowNotFound] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setShowNotFound(true), 2_000);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!showNotFound) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-background px-4"
        role="status"
        aria-live="polite"
        aria-label="Loading page"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-2 border-transparent border-t-current text-primary" />
          <span className="text-sm text-muted-foreground">Loading page…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    if (handleStaleChunkError(error)) return;
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },

      // ── Primary SEO ──────────────────────────────────────────────────────
      { title: brandText("{{brand}} — AI Market Intelligence & Pre-Market Opportunities") },
      {
        name: "description",
        content:
          brandText("{{brand}} is an AI-powered market intelligence platform. Explore PSX market signals, price forecasts, quantitative analysis and potential pre-market opportunities before the trading day begins."),
      },
      { name: "author", content: brandText("{{brand}}") },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "keywords", content: "AI market intelligence, pre-market opportunities, PSX predictions, Pakistan stock market analysis, PSX market signals, AI stock analysis, KSE-100 forecast, quantitative analysis, market scanner, stock market trends, PSX investing" },
      {
        name: "googlebot",
        content: "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1",
      },
      { name: "theme-color", content: "#0B0C0E" },
      { name: "rating", content: "general" },

      // ── Open Graph ───────────────────────────────────────────────────────
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: brandText("{{brand}}") },
      {
        property: "og:title",
        content: brandText("{{brand}} — Profit Starts Before the Market Opens"),
      },
      {
        property: "og:description",
        content:
          brandText("Find potential market opportunities before the opening bell. Explore AI-powered market signals, price forecasts and quantitative insights to prepare for the trading day."),
      },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: "https://psxl.live/favicon.png" },
      { property: "og:image:alt", content: "PSXL AI market intelligence and pre-market opportunity platform" },

      // ── Twitter / X ──────────────────────────────────────────────────────
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://psxl.live/favicon.png" },
      { name: "twitter:title", content: brandText("{{brand}} — Know More Before the Market Moves") },
      {
        name: "twitter:description",
        content:
          "Get ahead of the market with AI-powered signals, price forecasts and market intelligence. Explore potential opportunities before the trading day begins.",
      },

      // ── App/ / Mobile ─────────────────────────────────────────────────────
      { name: "application-name", content: brandText("{{brand}}") },
      { name: "apple-mobile-web-app-title", content: brandText("{{brand}}") },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "msapplication-TileColor", content: "#0B0C0E" },

      // ── Structured Data hint ─────────────────────────────────────────────
      { name: "category", content: "Finance, Tax, Accounting, Trading" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: "/mobile-chat.css" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "64x64" },
      { rel: "apple-touch-icon", href: "/favicon.png", sizes: "64x64" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const canonicalPath = pathname === "/" ? "" : pathname.replace(/\/+$/, "");
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": "https://psxl.live/#app",
        name: brandText("{{brand}}"),
        url: "https://psxl.live",
        applicationCategory: "FinanceApplication",
        provider: { "@type": "Organization", name: "ZehanX Technologies", url: "https://zehanxtech.vercel.app" },
        operatingSystem: "Web",
        description:
          "Pakistan Stock Exchange portfolio tracking, PSX trade ledger, broker statement imports, FIFO gain calculations, dividend tracking and PKR-based portfolio analytics.",
        offers: [
          {
            "@type": "Offer",
            name: "Starter",
            price: "0",
            priceCurrency: "USD",
            description: "Track your PSX trades without spreadsheets.",
          },
          {
            "@type": "Offer",
            name: "Investor",
            price: "3.99",
            priceCurrency: "USD",
            billingIncrement: "P1M",
            description: "$3.99/month or $29/year. 7-day free trial. True returns, holdings and dividend history.",
          },
          {
            "@type": "Offer",
            name: "Tax Pro",
            price: "7.99",
            priceCurrency: "USD",
            billingIncrement: "P1M",
            description: "$7.99/month or $54/year. Tax-ready records and reporting.",
          },
          {
            "@type": "Offer",
            name: "Pro Plus",
            price: "12.99",
            priceCurrency: "USD",
            billingIncrement: "P1M",
            description: "$12.99/month or $99/year. Multiple portfolios and advanced reporting.",
          },
        ],
        featureList: [
          "Multimodal trade confirmation parser (PDF, image, CSV)",
          "Currency-aware FIFO lot matching across supported exchanges",
          "Tax calculations for supported or user-configured profiles",
          "Traceable audit history",
          "AI anomaly detection and reconciliation",
          "Tax-loss harvesting suggestions",
          "Google OAuth and email authentication",
          "Multi-tenant row-level security",
        ],
      },
      {
        "@type": "Organization",
        "@id": "https://psxl.live/#org",
        name: brandText("{{brand}}"),
        url: "https://psxl.live",
        email: "ahmadjmaildhami@gmail.com",
        logo: "https://psxl.live/favicon.png",
      },
      {
        "@type": "WebSite",
        "@id": "https://psxl.live/#website",
        url: "https://psxl.live",
        name: brandText("{{brand}}"),
        description: "Pakistan Stock Exchange portfolio tracker, PSX trading ledger, dividend tracking and portfolio analytics.",
        publisher: { "@id": "https://psxl.live/#org" },
      },
    ],
  });

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <meta name="google-adsense-account" content="ca-pub-8326217027615592" />
        {/*
          AdSense is loaded only on public editorial/informational routes.
          Keep it off authenticated workspaces, sign-in flows and interactive
          demo screens, where advertising would be inappropriate.
        */}
        {(
          pathname === "/" ||
          pathname === "/blog" ||
          pathname.startsWith("/blog/") ||
          pathname === "/about" ||
          pathname === "/help" ||
          pathname === "/how-it-works" ||
          pathname === "/news" ||
          pathname.startsWith("/guides/")
        ) && (
          <script
            async
            src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8326217027615592"
            crossOrigin="anonymous"
          />
        )}
        <link rel="canonical" href={`https://psxl.live${canonicalPath}`} />
        <meta property="og:url" content={`https://psxl.live${canonicalPath}`} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      if (handleStaleChunkError(event.reason)) event.preventDefault();
    };
    const onError = (event: ErrorEvent) => {
      // A stale HTML document can reference hashed Vite bundles that no longer
      // exist in the active deployment. Resource-load errors do not always
      // include a useful Error object, so inspect the failed element as well.
      const target = event.target;
      const failedAsset =
        (target instanceof HTMLScriptElement && target.src) ||
        (target instanceof HTMLLinkElement && target.href) ||
        "";
      if (
        failedAsset &&
        (() => {
          try {
            return new URL(failedAsset, window.location.href).pathname.startsWith("/assets/");
          } catch {
            return false;
          }
        })()
      ) {
        handleStaleChunkError("Failed to fetch dynamically imported module");
        return;
      }
      handleStaleChunkError(event.error ?? event.message);
    };
    window.addEventListener("unhandledrejection", onRejection);
    // Capture is required because script/link resource errors do not bubble.
    window.addEventListener("error", onError, true);
    return () => {
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("error", onError, true);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <AuthProvider>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <Outlet />
            <Toaster position="bottom-right" />
            <Analytics />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
