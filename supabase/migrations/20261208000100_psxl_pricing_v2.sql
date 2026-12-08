-- PSXL pricing v2: Starter, Investor, Tax Pro, Pro Plus.
-- Existing subscription rows are migrated by the signed webhook/application layer;
-- this migration expands the database constraints and reference pricing table.

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_check;
UPDATE public.subscriptions SET plan = 'investor' WHERE plan = 'standard';
UPDATE public.subscriptions SET plan = 'tax_pro' WHERE plan = 'pro';
UPDATE public.subscriptions
SET plan = 'free'
WHERE plan IS NULL OR plan NOT IN ('free', 'standard', 'pro', 'investor', 'tax_pro', 'pro_plus');
ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_plan_check
  CHECK (plan IN ('free', 'investor', 'tax_pro', 'pro_plus'));

ALTER TABLE public.plan_pricing DROP CONSTRAINT IF EXISTS plan_pricing_plan_check;
UPDATE public.plan_pricing SET plan = 'investor', name = 'Investor', kelviq_plan_id = 'investor-plan' WHERE plan = 'standard';
UPDATE public.plan_pricing SET plan = 'tax_pro', name = 'Tax Pro', kelviq_plan_id = 'tax-pro-plan' WHERE plan = 'pro';
ALTER TABLE public.plan_pricing
  ADD CONSTRAINT plan_pricing_plan_check
  CHECK (plan IN ('free', 'investor', 'tax_pro', 'pro_plus'));

INSERT INTO public.plan_pricing (plan, name, monthly_price, yearly_price, trial_days, features, kelviq_plan_id)
VALUES
  ('free', 'Starter', 0, 0, 0, '{"manual_ledger":true}', 'free-plan'),
  ('investor', 'Investor', 399, 2900, 7, '{"true_returns":true,"holdings":true,"dividend_history":true}', 'investor-plan'),
  ('tax_pro', 'Tax Pro', 799, 5400, 0, '{"tax_ready_reports":true,"clean_records":true}', 'tax-pro-plan'),
  ('pro_plus', 'Pro Plus', 1299, 9900, 0, '{"multiple_portfolios":true,"advanced_reporting":true}', 'pro-plus-plan')
ON CONFLICT (plan) DO UPDATE SET
  name = EXCLUDED.name,
  monthly_price = EXCLUDED.monthly_price,
  yearly_price = EXCLUDED.yearly_price,
  trial_days = EXCLUDED.trial_days,
  features = EXCLUDED.features,
  kelviq_plan_id = EXCLUDED.kelviq_plan_id;
