-- Give every workspace an explicit display currency, defaulting to PKR.
-- Transaction and broker-account currencies remain independently recorded.
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS default_currency text NOT NULL DEFAULT 'PKR';

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_default_currency_check;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_default_currency_check
  CHECK (default_currency IN ('PKR', 'INR', 'USD', 'GBP', 'EUR', 'AED', 'CAD', 'AUD', 'CNY'));
