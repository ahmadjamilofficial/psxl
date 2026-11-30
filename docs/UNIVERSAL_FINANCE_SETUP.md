# Universal finance features — deployment and operations

This release adds a common account/transaction workspace, portfolio performance infrastructure, a corporate-actions register, a benchmark comparison and a read-only GoCardless Bank Account Data adapter.

## 1. Apply the database migration

Apply migrations in order using the Supabase CLI connected to the correct project:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The new migration is:
`supabase/migrations/20261130000200_portfolio_performance_and_corporate_actions.sql`

It creates:
- `portfolio_valuation_snapshots`: owner/admin-confirmed daily values, one currency per series, signed external cash flows.
- `portfolio_corporate_actions`: split/dividend/rights/merger event register, evidence URL and verification audit fields.
- `portfolio_benchmarks`: organisation-scoped benchmark definitions for future extensions.

The migration is additive. Do not mark a snapshot complete unless it includes all relevant cash and holdings in the same currency. Positive external flow means a deposit; negative means a withdrawal.

## 2. Time-weighted return (TWRR)

The Financial World page now has a daily valuation form for owners/admins. Record at least two complete snapshots for the same currency. TWRR links each period as:

`period return = (ending value - signed external flow) / beginning value - 1`

The system geometrically links those period returns. Missing/incomplete valuations are excluded; it does not manufacture missing daily values. A snapshot must be a complete total portfolio value, not just the securities account or one brokerage balance.

The authenticated API is also available:
- `GET /api/portfolio-performance?currency=USD`
- `POST /api/portfolio-performance`

Example body (replace values with verified amounts):
```json
{
  "date": "2026-11-30",
  "currency": "USD",
  "value": 12500,
  "externalFlow": 500,
  "cashValue": 1500,
  "holdingsValue": 11000,
  "confirmComplete": true
}
```
Cash plus holdings must reconcile to total value when both components are supplied. API access uses the signed-in user's bearer token; owners/admins only.

## 3. Benchmarks

The analytics page supports same-currency benchmark comparisons for configured currency mappings (S&P 500/USD, NIFTY 50/INR, KSE-100/PKR, FTSE 100/GBP, EURO STOXX 50/EUR, Nikkei 225/JPY, S&P/TSX/CAD, ASX 200/AUD and Hang Seng/HKD). Both portfolio and benchmark series are rebased to 100 and joined on exact shared valuation dates. A benchmark is not shown if the provider does not return the expected currency or enough common dates.

Market data depends on upstream exchange/provider availability and may be delayed. These charts are historical comparisons, not forecasts.

## 4. Corporate actions

Owners/admins can register a corporate action in Financial World. The event starts as **pending** and does not alter any holdings or tax lots. Add an HTTPS evidence URL and use **Verify** only after checking an official issuer or exchange notice. Verified stock split and reverse-split ratios adjust derived open-position quantities; raw source ledger entries remain unchanged.

For a split, enter the ratio as **new shares per old share** (e.g. 2 for 2-for-1; 0.1 for 1-for-10). Cash dividends are registered for reference; they are not auto-credited to ledger cash or tax lots. Mergers, rights issues, symbol changes and delistings are records only until dedicated accounting rules are implemented.

## 5. GoCardless Bank Account Data (read-only)

The integration catalog includes GoCardless Bank Account Data. It requires a GoCardless account and API Secret ID/Secret Key, plus a bank consent requisition completed by the account owner.

Setup:
1. Create API credentials in the GoCardless Bank Account Data dashboard.
2. Obtain an institution ID for the country and bank. Create an access token and list institutions:
   ```bash
   curl -X POST https://bankaccountdata.gocardless.com/api/v2/token/new/ \
     -H "Content-Type: application/json" \
     -d '{"secret_id":"YOUR_SECRET_ID","secret_key":"YOUR_SECRET_KEY"}'
   curl "https://bankaccountdata.gocardless.com/api/v2/institutions/?country=GB" \
     -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
   ```
3. Create a requisition using the institution ID and an HTTPS redirect URL on your application:
   ```bash
   curl -X POST https://bankaccountdata.gocardless.com/api/v2/requisitions/ \
     -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"redirect":"https://YOUR_APP_DOMAIN/bank-consent/complete","institution_id":"YOUR_INSTITUTION_ID","reference":"YOUR_UNIQUE_REFERENCE","user_language":"en"}'
   ```
   Open the returned `link` and let the account owner grant consent. When consent is complete, use the returned requisition `id`.
4. Add a GoCardless connection in PSXL with the Secret ID, Secret Key and completed requisition ID.
5. Test the connection, then sync. Access tokens are generated server-side during sync; never paste access tokens into PSXL.

The adapter reads account metadata, balances, booked and pending transactions. It does not call payment-initiation endpoints and cannot move money. Institution and account coverage varies by country and bank. GoCardless notes that some banks may limit each account endpoint to as few as four successful calls per day, so PSXL enforces an eight-hour minimum interval between syncs for this provider. Existing bank CSV statement imports remain available, including for regions where open-banking coverage is unavailable.

## 6. Forwarded email statements

The inbound email webhook is fail-closed. Configure all of:
- `EMAIL_WEBHOOK_SECRET`: long random secret.
- `EMAIL_WEBHOOK_ORG_ID`: UUID of the single organisation allowed to use this webhook.
- `SUPABASE_URL` (or `VITE_SUPABASE_URL`).
- `SUPABASE_SERVICE_ROLE_KEY`: server-only; never expose it to the browser.

Configure your inbound email provider to POST multipart/form-data to `/api/webhooks/email` and send the secret in `x-email-webhook-secret` (or an Authorization Bearer header). Do not put the secret in the URL. The endpoint accepts PDF, PNG/JPG, XLS/XLSX and CSV attachments up to 12 MB each, with a 25 MB request cap, stores them in the private `documents` bucket, attributes them to an organisation owner/admin and queues extraction jobs.

This initial webhook is pinned to one organisation per deployment. A multi-tenant production email inbox needs per-organisation tokens and verified inbound recipient routing; do not share one global webhook secret across customers.

## 7. What still needs external setup

Code cannot create third-party accounts, grant bank consent, provision credentials, apply Supabase migrations to your hosted project, or configure Vercel environment variables. In particular:
- GoCardless credentials and each customer's bank consent are external prerequisites.
- Bank coverage is not universal. For Pakistan and unsupported institutions, continue using statement imports until a supported licensed provider is available.
- Email forwarding requires an inbound email provider and the environment variables above.
- TWRR becomes meaningful only after complete daily valuation snapshots are consistently recorded.
- Corporate actions must be checked against authoritative issuer/exchange evidence; unverified entries never affect holdings.
