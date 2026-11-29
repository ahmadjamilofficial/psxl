-- PSXL production AI configuration and agent activity compatibility.
-- Safe to run from Lovable's Supabase SQL Editor. Does not contain credentials.
-- Supports both a fresh install and the earlier minimal activity-table shape.

BEGIN;

-- The core AI Operations control-plane migration must already be applied.
DO $preflight$
BEGIN
  IF to_regclass('public.agent_jobs') IS NULL
     OR to_regclass('public.agent_role_catalog') IS NULL
     OR to_regclass('public.agent_role_configs') IS NULL
     OR to_regclass('public.org_feature_flags') IS NULL THEN
    RAISE EXCEPTION
      'PSXL AI Operations prerequisites are missing. Apply supabase/migrations/20261128000100_ai_operations_control_plane.sql and the existing org_feature_flags migration first.';
  END IF;
END;
$preflight$;

-- 1) Server-only OpenRouter configuration (the API key remains in Edge Function Secrets).
CREATE TABLE IF NOT EXISTS public.psxl_ai_configuration (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1)
);

ALTER TABLE public.psxl_ai_configuration
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'openrouter',
  ADD COLUMN IF NOT EXISTS model text NOT NULL DEFAULT 'openrouter/free',
  ADD COLUMN IF NOT EXISTS api_endpoint text NOT NULL DEFAULT 'https://openrouter.ai/api/v1/chat/completions',
  ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

INSERT INTO public.psxl_ai_configuration (id, provider, model, api_endpoint, enabled)
VALUES (1, 'openrouter', 'openrouter/free', 'https://openrouter.ai/api/v1/chat/completions', true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.psxl_ai_configuration ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.psxl_ai_configuration FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.psxl_ai_configuration TO service_role;


-- 2) Add agent ownership to the existing job queue.
ALTER TABLE public.agent_jobs
  ADD COLUMN IF NOT EXISTS agent_role_code text;

UPDATE public.agent_jobs
SET agent_role_code = CASE
  WHEN trigger_type IN ('upload', 'ingestion', 'sheet_change') THEN 'ingestion_sync'
  WHEN trigger_type = 'cron_nightly' THEN 'reconciliation'
  WHEN trigger_type = 'cron_monthly' THEN 'compliance_audit'
  WHEN trigger_type IN ('manual', 'email') THEN 'exception_triage'
  ELSE 'reliability_maintenance'
END
WHERE agent_role_code IS NULL;


-- 3) Create the canonical event table if it does not exist.
CREATE TABLE IF NOT EXISTS public.agent_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_role_code text REFERENCES public.agent_role_catalog(role_code) ON DELETE CASCADE,
  job_id uuid REFERENCES public.agent_jobs(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('queued', 'started', 'completed', 'failed', 'updated')),
  status text NOT NULL,
  summary text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Upgrade the earlier minimal table shape without dropping existing rows.
ALTER TABLE public.agent_activity_events
  ADD COLUMN IF NOT EXISTS org_id uuid,
  ADD COLUMN IF NOT EXISTS agent_role_code text,
  ADD COLUMN IF NOT EXISTS summary text,
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $psxl$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'agent_activity_events'
      AND column_name = 'organization_id'
  ) THEN
    EXECUTE 'UPDATE public.agent_activity_events
             SET org_id = organization_id
             WHERE org_id IS NULL';
    EXECUTE 'ALTER TABLE public.agent_activity_events
             ALTER COLUMN organization_id DROP NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'agent_activity_events'
      AND column_name = 'message'
  ) THEN
    EXECUTE 'UPDATE public.agent_activity_events
             SET summary = COALESCE(summary, message)
             WHERE summary IS NULL';
    EXECUTE 'ALTER TABLE public.agent_activity_events
             ALTER COLUMN message DROP NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'agent_activity_events'
      AND column_name = 'metadata'
  ) THEN
    EXECUTE 'UPDATE public.agent_activity_events
             SET details = COALESCE(details, metadata, ''{}''::jsonb)
             WHERE details IS NULL OR details = ''{}''::jsonb';
    EXECUTE 'ALTER TABLE public.agent_activity_events
             ALTER COLUMN metadata DROP NOT NULL';
  END IF;

  EXECUTE 'UPDATE public.agent_activity_events e
           SET org_id = j.org_id
           FROM public.agent_jobs j
           WHERE e.job_id = j.id AND e.org_id IS NULL';

  EXECUTE 'UPDATE public.agent_activity_events e
           SET agent_role_code = j.agent_role_code
           FROM public.agent_jobs j
           WHERE e.job_id = j.id AND e.agent_role_code IS NULL';

  UPDATE public.agent_activity_events
  SET summary = COALESCE(summary, 'Existing agent activity'),
      details = COALESCE(details, '{}'::jsonb)
  WHERE summary IS NULL OR details IS NULL;

  IF EXISTS (
    SELECT 1 FROM public.agent_role_catalog
    WHERE role_code = 'reliability_maintenance'
  ) THEN
    UPDATE public.agent_activity_events
    SET agent_role_code = 'reliability_maintenance'
    WHERE agent_role_code IS NULL;
  END IF;
END;
$psxl$;

CREATE INDEX IF NOT EXISTS agent_activity_org_agent_created_idx
  ON public.agent_activity_events (org_id, agent_role_code, created_at DESC);

CREATE INDEX IF NOT EXISTS agent_activity_job_idx
  ON public.agent_activity_events (job_id);

ALTER TABLE public.agent_activity_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS agent_activity_members_read ON public.agent_activity_events;
DROP POLICY IF EXISTS "agent_activity_members_read" ON public.agent_activity_events;
CREATE POLICY "agent_activity_members_read"
  ON public.agent_activity_events FOR SELECT
  USING (
    org_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid() AND p.org_id = agent_activity_events.org_id
    )
  );
GRANT SELECT ON public.agent_activity_events TO authenticated;
GRANT ALL ON public.agent_activity_events TO service_role;


-- 4) Assign a role to new jobs and write durable activity events.
CREATE OR REPLACE FUNCTION public.assign_agent_job_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $psxl$
BEGIN
  IF NEW.agent_role_code IS NULL THEN
    NEW.agent_role_code := CASE
      WHEN NEW.trigger_type IN ('upload', 'ingestion', 'sheet_change') THEN 'ingestion_sync'
      WHEN NEW.trigger_type = 'cron_nightly' THEN 'reconciliation'
      WHEN NEW.trigger_type = 'cron_monthly' THEN 'compliance_audit'
      WHEN NEW.trigger_type IN ('manual', 'email') THEN 'exception_triage'
      ELSE 'reliability_maintenance'
    END;
  END IF;
  RETURN NEW;
END;
$psxl$;

CREATE OR REPLACE FUNCTION public.record_agent_job_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $psxl$
DECLARE
  event_name text;
  event_summary text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := 'queued';
    event_summary := 'Work queued from ' || replace(NEW.trigger_type, '_', ' ');
  ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
    event_name := CASE
      WHEN NEW.status = 'running' THEN 'started'
      WHEN NEW.status = 'done' THEN 'completed'
      WHEN NEW.status IN ('failed', 'failed_invariant', 'dead_letter') THEN 'failed'
      ELSE 'updated'
    END;
    event_summary := CASE
      WHEN NEW.status = 'running' THEN 'Agent started processing this job'
      WHEN NEW.status = 'done' THEN 'Agent completed this job'
      WHEN NEW.status IN ('failed', 'failed_invariant', 'dead_letter')
        THEN COALESCE(NEW.error_message, 'Agent job failed')
      ELSE 'Agent job status changed to ' || NEW.status
    END;
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.agent_activity_events
    (org_id, agent_role_code, job_id, event_type, status, summary, details)
  VALUES
    (NEW.org_id, NEW.agent_role_code, NEW.id, event_name, NEW.status,
     event_summary,
     jsonb_build_object(
       'trigger_type', NEW.trigger_type,
       'attempt_count', NEW.attempt_count,
       'result_summary', COALESCE(NEW.result_summary, '{}'::jsonb),
       'error_message', NEW.error_message
     ));

  RETURN NEW;
END;
$psxl$;

DROP TRIGGER IF EXISTS agent_job_role_before_insert ON public.agent_jobs;
CREATE TRIGGER agent_job_role_before_insert
BEFORE INSERT ON public.agent_jobs
FOR EACH ROW EXECUTE FUNCTION public.assign_agent_job_role();

DROP TRIGGER IF EXISTS agent_job_activity_after_change ON public.agent_jobs;
CREATE TRIGGER agent_job_activity_after_change
AFTER INSERT OR UPDATE OF status ON public.agent_jobs
FOR EACH ROW EXECUTE FUNCTION public.record_agent_job_activity();


-- 5) Enqueue autonomous monitoring jobs once per 15-minute slot.
CREATE OR REPLACE FUNCTION public.schedule_heartbeat()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $psxl$
DECLARE
  v_now_utc timestamp := now() AT TIME ZONE 'UTC';
  v_hour int;
  v_today text;
  v_month text;
  v_last_day boolean;
  v_slot bigint;
  v_nightly_count int := 0;
  v_monthly_count int := 0;
  v_monitor_count int := 0;
BEGIN
  v_hour := EXTRACT(HOUR FROM v_now_utc)::int;
  v_today := TO_CHAR(v_now_utc, 'YYYY-MM-DD');
  v_month := TO_CHAR(v_now_utc, 'YYYY-MM');
  v_last_day := DATE_TRUNC('month', v_now_utc + interval '1 day')
                <> DATE_TRUNC('month', v_now_utc);
  v_slot := FLOOR(EXTRACT(EPOCH FROM now()) / 900)::bigint;

  IF v_hour = 1 THEN
    INSERT INTO public.agent_jobs (org_id, trigger_type, idempotency_key)
    SELECT o.id, 'cron_nightly', 'nightly:' || o.id::text || ':' || v_today
    FROM public.organizations o
    JOIN public.org_feature_flags f ON f.org_id = o.id
    WHERE f.autonomous_agent = true
    ON CONFLICT (idempotency_key) DO NOTHING;
    GET DIAGNOSTICS v_nightly_count = ROW_COUNT;
  END IF;

  IF v_last_day AND v_hour = 23 THEN
    INSERT INTO public.agent_jobs (org_id, trigger_type, idempotency_key)
    SELECT o.id, 'cron_monthly', 'monthly:' || o.id::text || ':' || v_month
    FROM public.organizations o
    JOIN public.org_feature_flags f ON f.org_id = o.id
    WHERE f.autonomous_agent = true
    ON CONFLICT (idempotency_key) DO NOTHING;
    GET DIAGNOSTICS v_monthly_count = ROW_COUNT;
  END IF;

  INSERT INTO public.agent_jobs
    (org_id, trigger_type, trigger_payload, idempotency_key, agent_role_code)
  SELECT
    c.org_id,
    'agent_monitor',
    jsonb_build_object('agent_role_code', c.role_code, 'scheduled_slot', v_slot),
    'agent-monitor:' || c.org_id::text || ':' || c.role_code || ':' || v_slot::text,
    c.role_code
  FROM public.agent_role_configs c
  JOIN public.org_feature_flags f ON f.org_id = c.org_id
  WHERE f.autonomous_agent = true
    AND c.enabled = true
    AND c.role_code IN (
      'ingestion_sync', 'reconciliation', 'exception_triage',
      'compliance_audit', 'reliability_maintenance'
    )
  ON CONFLICT (idempotency_key) DO NOTHING;
  GET DIAGNOSTICS v_monitor_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'nightly_enqueued', v_nightly_count,
    'monthly_enqueued', v_monthly_count,
    'agent_monitor_jobs_enqueued', v_monitor_count,
    'monitor_interval_minutes', 15,
    'checked_at', now()
  );
END;
$psxl$;

REVOKE ALL ON FUNCTION public.schedule_heartbeat() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.schedule_heartbeat() TO service_role;

COMMIT;

-- Verification: these should all be true / non-null.
SELECT
  to_regclass('public.psxl_ai_configuration') IS NOT NULL AS ai_configuration_exists,
  to_regclass('public.agent_jobs') IS NOT NULL AS agent_jobs_exists,
  to_regclass('public.agent_activity_events') IS NOT NULL AS activity_events_exists,
  to_regprocedure('public.schedule_heartbeat()') IS NOT NULL AS heartbeat_exists;
