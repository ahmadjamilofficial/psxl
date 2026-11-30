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

## 6. Workspace email notifications (Gmail SMTP)

PSXL sends important workspace alerts (warning/error severity) through the configured Gmail account. Routine informational and success notifications remain in the in-app notification center to avoid unnecessary email.

### Supabase Edge Function secrets

Set these secrets in the Supabase project that hosts PSXL Edge Functions (Dashboard → Edge Functions → Secrets, or via Supabase CLI):

- `GMAIL_USER`: the Gmail sender address.
- `APP_PASSWORD`: a Gmail App Password (store it only as a secret; never commit it).
- `NOTIFICATION_WEBHOOK_SECRET`: a separate, randomly generated secret used to authenticate the database webhook.
- `SUPABASE_SERVICE_ROLE_KEY`: the project's service-role key, required by the existing notification delivery function.

The Gmail credentials previously added to Vercel are not automatically available to Supabase Edge Functions. Add the same `GMAIL_USER` and newly rotated `APP_PASSWORD` as Supabase Edge Function secrets too. Do not put these values in source code, SQL, or client-side environment variables.

### Database webhook

In Supabase Dashboard → Database → Webhooks, create or update a webhook:

- Table: `public.notifications`
- Event: `INSERT`
- Type: Supabase Edge Function
- Function: `send-notification`
- HTTP header: `x-psxl-webhook-secret: YOUR_NOTIFICATIONS_WEBHOOK_SECRET`

The header value must exactly match `NOTIFICATION_WEBHOOK_SECRET`. The function re-reads the canonical notification row, resolves the recipient from the authenticated Supabase user record, respects `notification_prefs`, and sends only warning/error alerts. It does not accept arbitrary recipient addresses or notification text from an unauthenticated caller.

The sender uses Gmail SMTP over TLS on port 465. The same sender also delivers workspace invitation emails initiated by an authenticated owner/admin; the function rechecks workspace membership and the pending invitation before sending. Gmail must have 2-Step Verification enabled and an App Password generated for this account. If delivery fails, check the Supabase Edge Function logs; never expose the App Password in logs or support messages.

## 7. Inbound email imports

Inbound email ingestion and the old `/api/webhooks/email` endpoint have been removed. Users continue to import financial statements through the authenticated Documents / Import workflow. The Gmail account is used only as PSXL's outbound notification sender.
