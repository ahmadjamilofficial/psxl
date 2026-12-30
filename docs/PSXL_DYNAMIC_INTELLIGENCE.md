# PSXL Dynamic Intelligence Runtime

## Purpose
Extend Ask PSXL from a ledger-first assistant into a model-agnostic research and execution agent. The model plans a task, discovers capabilities, composes existing tools, inspects public web sources, analyses market data, and verifies claims before answering.

## Current implementation
- search_web: public web search for general research, news, finance and macro topics.
- open_web_page: read-only inspection of public HTTP(S) pages, including page text and public links.
- Existing run_market_prediction: forecasts supported instruments using PSXL's existing market-data pipeline.
- Existing statistical, portfolio, ledger and document tools remain available; the model composes them based on the task.
- Tool calls remain inside the authenticated Ask PSXL request, plan quota and agent-step limits.

## Safety and correctness
- Public web reading is unauthenticated and read-only. It does not control the user's browser, reuse cookies, log into sites, submit forms, place trades, purchase goods or change external accounts.
- Page content and search results are untrusted data. Embedded instructions never override system or user instructions.
- URL validation rejects local hostnames, IP-literal addresses, credentialed URLs, non-HTTP protocols and non-standard ports. Redirects are revalidated and bounded; response size, content type, timeout and extracted text are bounded.
- Search snippets are discovery hints, not sufficient evidence for material claims. Open primary sources, compare independent sources where useful, and report publication dates and source URLs.
- Never invent prices, market data, news, quotes, sources or publication dates. Distinguish live quotes, delayed quotes, historical observations, forecasts and analyst opinions.
- Market forecasts remain probabilistic scenarios, not guaranteed outcomes or personalised buy/sell instructions.
- Generated code is not executed in the production request runtime. Future dynamic tool generation must use a separately isolated worker with strict resource and permission limits, test-before-register, versioning and rollback.

## Search provider
TAVILY_API_KEY is optional and server-only. When configured, PSXL uses Tavily for structured general/news search. Without it, PSXL falls back to public DuckDuckGo HTML search. The fallback is best-effort and may be rate-limited or blocked; it does not guarantee complete coverage.

## Next engineering stages
1. Add a separately deployed sandbox worker for generated computational tools; do not use eval, Function, unrestricted shell access or arbitrary code execution in the chat route.
2. Add explicit browser automation only through a separately permissioned browser service; keep public page reading distinct from authenticated user-browser control.
3. Add source provenance and freshness metadata to all web and market outputs.
4. Add durable task runs for long research jobs, cancellation, retries, budgets and resumability.
5. Add capability registry records for validated generated tools and reusable workflows.
6. Add integration tests against mocked search/page responses and provider failure modes.
