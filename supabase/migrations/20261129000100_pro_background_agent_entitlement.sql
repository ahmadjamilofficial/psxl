-- Enable background agent processing only for paid Pro workspaces.
-- Pro includes backgroundTasks in src/lib/plans.ts; Basic and Standard do not.

CREATE TABLE IF NOT EXISTS public.org_feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE CASCADE,
  autonomous_agent BOOLEAN NOT NULL DEFAULT FALSE,
  max_connected_sources INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.org_feature_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_feature_flags_select" ON public.org_feature_flags;
CREATE POLICY "org_feature_flags_select"
  ON public.org_feature_flags
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.org_id = org_feature_flags.org_id
    )
  );

INSERT INTO public.org_feature_flags (org_id, autonomous_agent)
SELECT s.org_id, TRUE
FROM public.subscriptions s
WHERE s.plan IN ('pro', 'enterprise')
  AND s.status IN ('active', 'trialing')
  AND COALESCE(s.cancel_at_period_end, FALSE) = FALSE
  AND (s.status <> 'trialing' OR COALESCE(s.trial_end_at > NOW(), FALSE))
ON CONFLICT (org_id) DO UPDATE
SET autonomous_agent = TRUE;

CREATE OR REPLACE FUNCTION public.sync_pro_background_agent_entitlement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enabled BOOLEAN;
BEGIN
  v_enabled :=
    NEW.plan IN ('pro', 'enterprise')
    AND NEW.status IN ('active', 'trialing')
    AND COALESCE(NEW.cancel_at_period_end, FALSE) = FALSE
    AND (NEW.status <> 'trialing' OR COALESCE(NEW.trial_end_at > NOW(), FALSE));

  INSERT INTO public.org_feature_flags (org_id, autonomous_agent)
  VALUES (NEW.org_id, v_enabled)
  ON CONFLICT (org_id) DO UPDATE
  SET autonomous_agent = EXCLUDED.autonomous_agent;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_pro_background_agent_entitlement_after_subscription
  ON public.subscriptions;
CREATE TRIGGER sync_pro_background_agent_entitlement_after_subscription
AFTER INSERT OR UPDATE OF plan, status, trial_end_at, cancel_at_period_end
ON public.subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.sync_pro_background_agent_entitlement();
