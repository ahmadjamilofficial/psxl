-- Keep cancelled paid plans active through their provider-confirmed period end.
-- A cancellation request stops renewal; it must not revoke already-paid access.
-- Trial access is based on the server-issued trial_end_at timestamp.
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
BEGIN
  SELECT lower(coalesce(s.plan, 'free')),
         lower(coalesce(s.status, 'inactive')),
         s.current_period_end,
         s.trial_end_at
    INTO v_plan, v_status, v_end, v_trial_end
  FROM public.subscriptions s
  WHERE s.org_id = p_org_id
  LIMIT 1;

  IF NOT FOUND OR v_status NOT IN ('active', 'trialing') THEN
    RETURN 'free';
  END IF;

  IF v_status = 'trialing' THEN
    IF v_trial_end IS NULL OR v_trial_end <= now() THEN
      RETURN 'free';
    END IF;
  ELSIF v_end IS NOT NULL AND v_end <= now() THEN
    RETURN 'free';
  END IF;

  IF v_plan IN ('pro_plus', 'pro-plus', 'enterprise', 'pro') THEN RETURN 'pro_plus'; END IF;
  IF v_plan IN ('tax_pro', 'tax-pro', 'taxpro') THEN RETURN 'tax_pro'; END IF;
  IF v_plan IN ('investor', 'standard') THEN RETURN 'investor'; END IF;
  RETURN 'free';
END;
$$;

COMMENT ON FUNCTION public.psxl_effective_plan(uuid) IS
  'Resolves the server-confirmed PSXL plan. Trial access ends at trial_end_at; cancellation at period end preserves access until current_period_end.';
