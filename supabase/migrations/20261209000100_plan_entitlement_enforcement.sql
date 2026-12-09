-- PSXL plan enforcement at the database boundary.
-- This protects direct Supabase writes and imports, not only UI/API requests.

CREATE OR REPLACE FUNCTION public.psxl_effective_plan(p_org_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text := 'free';
  v_status text := 'inactive';
  v_end timestamptz;
  v_trial_end timestamptz;
  v_cancel boolean := false;
BEGIN
  SELECT lower(coalesce(s.plan, 'free')),
         lower(coalesce(s.status, 'inactive')),
         s.current_period_end,
         s.trial_end_at,
         coalesce(s.cancel_at_period_end, false)
    INTO v_plan, v_status, v_end, v_trial_end, v_cancel
  FROM public.subscriptions s
  WHERE s.org_id = p_org_id
  LIMIT 1;

  IF NOT FOUND OR v_cancel THEN
    RETURN 'free';
  END IF;

  IF v_status NOT IN ('active', 'trialing') THEN
    RETURN 'free';
  END IF;

  IF v_status = 'trialing' AND (v_trial_end IS NULL OR v_trial_end <= now()) THEN
    RETURN 'free';
  END IF;

  IF v_end IS NOT NULL AND v_end <= now() THEN
    RETURN 'free';
  END IF;

  IF v_plan IN ('pro_plus', 'pro-plus', 'enterprise', 'pro') THEN RETURN 'pro_plus'; END IF;
  IF v_plan IN ('tax_pro', 'tax-pro', 'taxpro') THEN RETURN 'tax_pro'; END IF;
  IF v_plan IN ('investor', 'standard') THEN RETURN 'investor'; END IF;
  RETURN 'free';
END;
$$;

CREATE OR REPLACE FUNCTION public.psxl_enforce_plan_insert_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_limit integer;
  v_used bigint;
  v_label text;
BEGIN
  IF NEW.org_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Serialize inserts per workspace so concurrent requests cannot overspend a quota.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.org_id::text, 0));
  v_plan := public.psxl_effective_plan(NEW.org_id);

  IF TG_TABLE_NAME = 'transactions' THEN
    v_limit := CASE v_plan
      WHEN 'investor' THEN 10000
      WHEN 'tax_pro' THEN 100000
      WHEN 'pro_plus' THEN NULL
      ELSE 500
    END;
    IF v_limit IS NOT NULL THEN
      SELECT count(*) INTO v_used
      FROM public.transactions
      WHERE org_id = NEW.org_id
        AND created_at >= now() - interval '30 days';
      IF v_used >= v_limit THEN
        RAISE EXCEPTION 'PLAN_LIMIT_TRANSACTIONS: Your % plan allows % ledger entries per rolling 30 days.', v_plan, v_limit
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'documents' THEN
    v_limit := CASE v_plan
      WHEN 'investor' THEN 30
      WHEN 'tax_pro' THEN 1000
      WHEN 'pro_plus' THEN 10000
      ELSE 2
    END;
    SELECT count(*) INTO v_used
    FROM public.documents
    WHERE org_id = NEW.org_id
      AND created_at >= now() - interval '30 days';
    IF v_used >= v_limit THEN
      RAISE EXCEPTION 'PLAN_LIMIT_UPLOADS: Your % plan allows % statement uploads per rolling 30 days.', v_plan, v_limit
        USING ERRCODE = 'P0001';
    END IF;

  ELSIF TG_TABLE_NAME = 'broker_accounts' THEN
    v_limit := CASE v_plan
      WHEN 'investor' THEN 3
      WHEN 'tax_pro' THEN 10
      WHEN 'pro_plus' THEN NULL
      ELSE 1
    END;
    IF v_limit IS NOT NULL THEN
      SELECT count(*) INTO v_used FROM public.broker_accounts WHERE org_id = NEW.org_id;
      IF v_used >= v_limit THEN
        RAISE EXCEPTION 'PLAN_LIMIT_BROKER_ACCOUNTS: Your % plan allows % broker accounts.', v_plan, v_limit
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'tax_profiles' THEN
    v_limit := CASE v_plan
      WHEN 'investor' THEN 2
      WHEN 'tax_pro' THEN NULL
      WHEN 'pro_plus' THEN NULL
      ELSE 1
    END;
    IF v_limit IS NOT NULL THEN
      SELECT count(*) INTO v_used FROM public.tax_profiles WHERE org_id = NEW.org_id;
      IF v_used >= v_limit THEN
        RAISE EXCEPTION 'PLAN_LIMIT_TAX_PROFILES: Your % plan allows % tax profiles.', v_plan, v_limit
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'org_invites' THEN
    IF v_plan = 'free' THEN
      RAISE EXCEPTION 'PLAN_FEATURE_TEAM: Team invitations require an Investor plan or higher.'
        USING ERRCODE = 'P0001';
    END IF;
    v_limit := CASE v_plan WHEN 'investor' THEN 3 WHEN 'tax_pro' THEN 10 ELSE NULL END;
    IF v_limit IS NOT NULL THEN
      SELECT count(*) INTO v_used FROM public.profiles WHERE org_id = NEW.org_id;
      SELECT v_used + count(*) INTO v_used FROM public.org_invites
        WHERE org_id = NEW.org_id AND status = 'pending' AND expires_at > now();
      IF v_used >= v_limit THEN
        RAISE EXCEPTION 'PLAN_LIMIT_TEAM: Your % plan allows % workspace members including pending invitations.', v_plan, v_limit
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'financial_watchlist_items' THEN
    v_limit := CASE v_plan WHEN 'investor' THEN 100 WHEN 'tax_pro' THEN 500 WHEN 'pro_plus' THEN NULL ELSE 10 END;
    IF v_limit IS NOT NULL THEN
      SELECT count(*) INTO v_used FROM public.financial_watchlist_items WHERE org_id = NEW.org_id;
      IF v_used >= v_limit THEN
        RAISE EXCEPTION 'PLAN_LIMIT_WATCHLIST: Your % plan allows % saved watchlist symbols.', v_plan, v_limit
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS psxl_plan_limit_transactions ON public.transactions;
CREATE TRIGGER psxl_plan_limit_transactions
BEFORE INSERT ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.psxl_enforce_plan_insert_limits();

DROP TRIGGER IF EXISTS psxl_plan_limit_documents ON public.documents;
CREATE TRIGGER psxl_plan_limit_documents
BEFORE INSERT ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.psxl_enforce_plan_insert_limits();

DROP TRIGGER IF EXISTS psxl_plan_limit_broker_accounts ON public.broker_accounts;
CREATE TRIGGER psxl_plan_limit_broker_accounts
BEFORE INSERT ON public.broker_accounts
FOR EACH ROW EXECUTE FUNCTION public.psxl_enforce_plan_insert_limits();

DROP TRIGGER IF EXISTS psxl_plan_limit_tax_profiles ON public.tax_profiles;
CREATE TRIGGER psxl_plan_limit_tax_profiles
BEFORE INSERT ON public.tax_profiles
FOR EACH ROW EXECUTE FUNCTION public.psxl_enforce_plan_insert_limits();

DROP TRIGGER IF EXISTS psxl_plan_limit_org_invites ON public.org_invites;
CREATE TRIGGER psxl_plan_limit_org_invites
BEFORE INSERT ON public.org_invites
FOR EACH ROW EXECUTE FUNCTION public.psxl_enforce_plan_insert_limits();

DROP TRIGGER IF EXISTS psxl_plan_limit_watchlist_items ON public.financial_watchlist_items;
CREATE TRIGGER psxl_plan_limit_watchlist_items
BEFORE INSERT ON public.financial_watchlist_items
FOR EACH ROW EXECUTE FUNCTION public.psxl_enforce_plan_insert_limits();

COMMENT ON FUNCTION public.psxl_effective_plan(uuid) IS
  'Resolves the subscription-backed PSXL plan for database-level quota enforcement.';
COMMENT ON FUNCTION public.psxl_enforce_plan_insert_limits() IS
  'Enforces rolling ledger and upload quotas plus broker-account and tax-profile caps.';
