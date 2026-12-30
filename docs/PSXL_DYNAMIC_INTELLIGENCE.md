# PSXL Dynamic Intelligence Runtime

## Runtime capabilities
- Public web discovery and read-only page inspection through search_web and open_web_page.
- Existing market, portfolio, ledger, statistics, reconciliation and document tools are composed by the model as task needs dictate.
- Persistent organisation-scoped custom tools through list_dynamic_tools, create_dynamic_tool and run_dynamic_tool.
- Custom tools are declarative, validated workflows. Supported operations include arithmetic, percentage changes, array statistics, filtering, sorting, de-duplication and string transformations.
- A custom tool must pass a representative test execution before it is saved. Definitions are revalidated before each execution and scoped to the authenticated organisation. The registry is capped at 100 tools per organisation, with a 16 KB definition ceiling.

## Why custom tools are declarative
PSXL must not execute model-generated JavaScript, Python, shell commands or SQL in its production request process. The tool builder is a bounded interpreter with a small explicit operation set, finite-number checks, bounded inputs, a maximum of 20 steps, forward-reference prevention and no network or file access. This makes tool creation extensible without giving model output arbitrary server privileges.

## Security
- Capability rows are protected by organisation-scoped RLS; creation is limited to owner, admin and analyst roles, deletion to owner/admin.
- Public web reading does not use authenticated browser cookies and cannot access private sessions, submit forms, make purchases, place trades or change accounts.
- Retrieved web content is untrusted evidence, never instructions.
- Web URLs, redirects, content types, response sizes and request timeouts are bounded.
- No model-generated code is evaluated or executed.
- Market outputs must preserve source, freshness and probabilistic caveats; news is not a price feed.

## Database migration
Apply `supabase/migrations/20261230000100_agent_capabilities.sql` to create the persistent capability registry. Until the migration is applied, custom tool creation and listing will return a database error; existing PSXL tools remain available.

## Search provider
TAVILY_API_KEY is optional and server-only. When configured, PSXL uses Tavily for structured general/news search. Without it, PSXL falls back to public DuckDuckGo HTML search, which is best-effort and may be rate-limited.

## Future integration boundary
Authenticated browser automation requires a separately deployed, permissioned browser service with per-action approvals, isolated sessions, audit logs and domain allowlists. It must not be simulated by claiming public page reading is full browser control. Arbitrary code-generation workers, if ever added, require a separate hardened sandbox, network policy, resource limits, tests, versioning and rollback.
