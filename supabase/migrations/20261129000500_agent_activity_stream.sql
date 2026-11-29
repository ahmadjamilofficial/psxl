-- Per-agent execution ownership and a durable activity feed for PSXL AI Operations.
-- This migration augments the existing queue; it does not create demo activity.

ALTER TABLE public.agent_jobs
  ADD COLUMN IF NOT EXISTS agent_role_code TEXT
  REFERENCES public.agent_role_catalog(role_code) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS agent_jobs_org_agent_created_idx
  ON public.agent_jobs (org_id, agent_role_code, created_at DESC);

-- Assign legacy and future jobs to the agent responsible for their trigger.
UPDATE public.agent_jobs
SET agent_role_code = CASE
  WHEN trigger_type IN ('upload', 'ingestion', 'sheet_change') THEN 'ingestion_sync'
  WHEN trigger_type = 'cron_nightly' THEN 'reconciliation'
  WHEN trigger_type = 'cron_monthly' THEN 'compliance_audit'
  WHEN trigger_type IN ('manual', 'email') THEN 'exception_triage'
  ELSE 'reliability_maintenance'
END
WHERE agent_role_code IS NULL;

CREATE TABLE IF NOT EXISTS public.agent_activity_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_role_code TEXT NOT NULL REFERENCES public.agent_role_catalog(role_code) ON DELETE CASCADE,
  job_id UUID REFERENCES public.agent_jobs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('queued', 'started', 'completed', 'failed', 'updated')),
  status TEXT NOT NULL,
  summary TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS agent_activity_org_agent_created_idx
  ON public.agent_activity_events (org_id, agent_role_code, created_at DESC);

ALTER TABLE public.agent_activity_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent_activity_members_read" ON public.agent_activity_events;
CREATE POLICY "agent_activity_members_read"
  ON public.agent_activity_events FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.org_id = agent_activity_events.org_id
  ));

CREATE OR REPLACE FUNCTION public.assign_agent_job_role()
RETURNS TRIGGER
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
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $psxl$
DECLARE
  event_name TEXT;
  event_summary TEXT;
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
      WHEN NEW.status IN ('failed', 'failed_invariant', 'dead_letter') THEN COALESCE(NEW.error_message, 'Agent job failed')
      ELSE 'Agent job status changed to ' || NEW.status
    END;
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.agent_activity_events
    (org_id, agent_role_code, job_id, event_type, status, summary, details)
  VALUES
    (NEW.org_id, NEW.agent_role_code, NEW.id,
     event_name, NEW.status, event_summary,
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

-- Add the activity table to Supabase Realtime when the publication is available.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'agent_activity_events'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_activity_events;
  END IF;
END;
$$;
