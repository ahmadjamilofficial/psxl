-- Queue bounded hourly reconciliation for active Pro workspaces.
-- The GitHub Actions autopilot calls this function every five minutes and drains
-- the durable queue. Jobs are idempotent within each UTC hour.

CREATE OR REPLACE FUNCTION public.schedule_heartbeat()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reconcile_count INT := 0;
  v_monthly_count INT := 0;
  v_hour_bucket TEXT := TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD-HH24');
  v_month TEXT := TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM');
  v_last_day BOOLEAN :=
    DATE_TRUNC('month', (NOW() AT TIME ZONE 'UTC') + INTERVAL '1 day')
    <> DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC');
BEGIN
  INSERT INTO public.agent_jobs (org_id, trigger_type, idempotency_key)
  SELECT
    f.org_id,
    'cron_nightly',
    'reconcile:' || f.org_id::TEXT || ':' || v_hour_bucket
  FROM public.org_feature_flags f
  WHERE f.autonomous_agent = TRUE
  ON CONFLICT (idempotency_key) DO NOTHING;
  GET DIAGNOSTICS v_reconcile_count = ROW_COUNT;

  IF v_last_day THEN
    INSERT INTO public.agent_jobs (org_id, trigger_type, idempotency_key)
    SELECT
      f.org_id,
      'cron_monthly',
      'monthly:' || f.org_id::TEXT || ':' || v_month
    FROM public.org_feature_flags f
    WHERE f.autonomous_agent = TRUE
    ON CONFLICT (idempotency_key) DO NOTHING;
    GET DIAGNOSTICS v_monthly_count = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'reconciliation_enqueued', v_reconcile_count,
    'monthly_enqueued', v_monthly_count,
    'checked_at', NOW()
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.schedule_heartbeat() TO authenticated, service_role;
