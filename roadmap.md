# Roadmap

## Current request — PSX tax and data (Dec 2026)
- [ ] Replace country-static tax calculation with PSX fiscal-year rules driven by trade/acquisition dates and taxpayer status; add tests.
- [ ] Add PSX-only tax and after-tax return charts derived from ledger transactions.
- [ ] Verify and repair PSX quote/company data handling, freshness timestamps, and automatic refresh using an authorized data source (waiting on license/feed confirmation).
- [ ] Validate Tax Center calculations, PSX market-source behavior, and relevant build/tests.

- [x] Stage Wab logos (dark/light) as CDN assets + favicon in public/
- [x] Rebrand Wab everywhere (Logo component, nav, metadata, site pages, dashboard shell)
- [ ] Remove AI credit usage bar from ParserWorkspace
- [ ] Verify/finish plan entitlements in api/chat.ts (Free/Pro/Enterprise limits)
- [ ] Ledger add/delete buttons
- [ ] Keep unsent chat text after reload
- [ ] Redesign home page (premium minimal AI-first, Manus-like) using Wab branding
- [ ] Verify AI works with a real prompt end-to-end
- [ ] Build/typecheck clean
