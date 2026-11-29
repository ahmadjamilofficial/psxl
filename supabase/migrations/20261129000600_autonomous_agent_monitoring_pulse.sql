-- Periodic, role-specific agent sweeps.
-- Each enabled autonomous workspace gets a bounded read-only monitoring job
-- for every enabled customer agent on each 15-minute Autopilot pulse.

CREATE OR REPLACE FUNCTION public.schedule_heartbeat()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $psxl$
DECLARE
  v_now_utc TIMESTAMP := NOW() AT TIME ZONE 'UTC';
  v_hour INT;
  v_today TEXT;
  v_month TEXT;
  v_last_day BOOLEAN;
  v_slot BIGINT;
  v_nightly_count INT := 0;
  v_monthly_count INT := 0;
  v_monitor_count INT := 0;
BEGIN
  v_hour := EXTRACT(HOUR FROM v_now_utc)::INT;
  v_today := TO_CHAR(v_now_utc, 'YYYY-MM-DD');
  v_month := TO_CHAR(v_now_utc, 'YYYY-MM');
  v_last_day := DATE_TRUNC('month', v_now_utc + INTERVAL '1 day') <> DATE_TRUNC('month', v_now_utc);
  v_slot := FLOOR(EXTRACT(EPOCH FROM NOW()) / 900)::BIGINT;

  -- Preserve the existing nightly and month-end schedules.
  IF v_hour = 1 THEN
    INSERT INTO public.agent_jobs (org_id, trigger_type, idempotency_key)
    SELECT o.id, 'cron_nightly', 'nightly:' || o.id::TEXT || ':' || v_today
    FROM public.organizations o
    JOIN public.org_feature_flags f ON f.org_id = o.id
    WHERE f.autonomous_agent = TRUE
    ON CONFLICT (idempotency_key) DO NOTHING;
    GET DIAGNOSTICS v_nightly_count = ROW_COUNT;
  END IF;

  IF v_last_day AND v_hour = 23 THEN
    INSERT INTO public.agent_jobs (org_id, trigger_type, idempotency_key)
    SELECT o.id, 'cron_monthly', 'monthly:' || o.id::TEXT || ':' || v_month
    FROM public.organizations o
    JOIN public.org_feature_flags f ON f.org_id = o.id
    WHERE f.autonomous_agent = TRUE
    ON CONFLICT (idempotency_key) DO NOTHING;
    GET DIAGNOSTICS v_monthly_count = ROW_COUNT;
  END IF;

  -- Run each enabled customer-facing agent once per 15-minute slot.
  INSERT INTO public.agent_jobs
    (org_id, trigger_type, trigger_payload, idempotency_key, agent_role_code)
  SELECT
    c.org_id,
    'agent_monitor',
    jsonb_build_object('agent_role_code', c.role_code, 'scheduled_slot', v_slot),
    'agent-monitor:' || c.org_id::TEXT || ':' || c.role_code || ':' || v_slot::TEXT,
    c.role_code
  FROM public.agent_role_configs c
  JOIN public.org_feature_flags f ON f.org_id = c.org_id
  WHERE f.autonomous_agent = TRUE
    AND c.enabled = TRUE
    AND c.role_code IN (
      'ingestion_sync',
      'reconciliation',
      'exception_triage',
      'compliance_audit',
      'reliability_maintenance'
    )
  ON CONFLICT (idempotency_key) DO NOTHING;
  GET DIAGNOSTICS v_monitor_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'nightly_enqueued', v_nightly_count,
    'monthly_enqueued', v_monthly_count,
    'agent_monitor_jobs_enqueued', v_monitor_count,
    'monitor_interval_minutes', 15,
    'checked_at', NOW()
  );
END;
$psxl$;

REVOKE EXECUTE ON FUNCTION public.schedule_heartbeat() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.schedule_heartbeat() FROM anon;
REVOKE EXECUTE ON FUNCTION public.schedule_heartbeat() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.schedule_heartbeat() TO service_role;
