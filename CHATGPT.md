# CHATGPT.md — Engineering Working Agreement

Use these rules for every change in this repository.

## Think before coding
- State assumptions and uncertainties before implementation.
- If multiple interpretations are plausible, explain them instead of silently choosing.
- Prefer the simplest solution; challenge unnecessary complexity.
- Ask one focused question when a requirement is genuinely ambiguous.

## Simplicity first
- Make the minimum change that solves the stated problem.
- Do not add speculative features, abstractions, configurability, or unrelated refactors.
- Keep error handling proportional to realistic failure modes.

## Surgical changes
- Touch only files required by the request.
- Preserve existing architecture and conventions.
- Every changed line must trace to a stated requirement or a necessary regression fix.
- Remove only imports, variables, and functions made unused by the change.

## Goal-driven execution
- Define observable success criteria before implementation.
- Reproduce bugs where possible and add or update tests.
- Run the narrowest relevant tests first, then lint/build as appropriate.
- Inspect the final diff and verify the pushed commit on `main`.
- Do not claim a test, deployment, API call, or runtime behavior succeeded unless it was actually observed.
- If external secrets, provider dashboards, migrations, or deployment access prevent verification, state exactly what remains unverified.

## Multi-step work
For each multi-step task, keep a brief plan:
1. Identify the failing path and its root cause.
2. Make minimal code changes and add regression coverage.
3. Run relevant tests and static checks.
4. Push to `main` and verify the commit and CI result.
5. Report any remaining production configuration or deployment dependency.

## Safety and financial data
- Never fabricate transactions, provider responses, jobs, or agent activity.
- All ledger mutations must remain tenant-scoped, auditable, and subject to existing approval policies.
- Continuous workers must be idempotent, bounded, observable, and cost-controlled; do not poll or invoke models every second without a demonstrated need.
