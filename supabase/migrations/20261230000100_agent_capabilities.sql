-- Persistent, organisation-scoped registry for validated PSXL custom tools.
-- Definitions are declarative workflows, never arbitrary source code.
CREATE TABLE IF NOT EXISTS public.agent_capabilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (name ~ '^custom_[a-z][a-z0-9_]{1,43}$'),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 8 AND 500),
  definition JSONB NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, name)
);

CREATE INDEX IF NOT EXISTS agent_capabilities_org_status_idx
  ON public.agent_capabilities (org_id, status, created_at DESC);

ALTER TABLE public.agent_capabilities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent_capabilities_members_read" ON public.agent_capabilities;
CREATE POLICY "agent_capabilities_members_read"
  ON public.agent_capabilities FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.org_id = agent_capabilities.org_id
  ));

DROP POLICY IF EXISTS "agent_capabilities_members_insert" ON public.agent_capabilities;
CREATE POLICY "agent_capabilities_members_insert"
  ON public.agent_capabilities FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.org_id = agent_capabilities.org_id
        AND p.role IN ('owner', 'admin', 'analyst')
    )
  );

DROP POLICY IF EXISTS "agent_capabilities_members_update" ON public.agent_capabilities;
CREATE POLICY "agent_capabilities_members_update"
  ON public.agent_capabilities FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.org_id = agent_capabilities.org_id
      AND p.role IN ('owner', 'admin', 'analyst')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.org_id = agent_capabilities.org_id
      AND p.role IN ('owner', 'admin', 'analyst')
  ));

DROP POLICY IF EXISTS "agent_capabilities_members_delete" ON public.agent_capabilities;
CREATE POLICY "agent_capabilities_members_delete"
  ON public.agent_capabilities FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.org_id = agent_capabilities.org_id
      AND p.role IN ('owner', 'admin')
  ));

DROP TRIGGER IF EXISTS agent_capabilities_updated_at ON public.agent_capabilities;
CREATE TRIGGER agent_capabilities_updated_at
BEFORE UPDATE ON public.agent_capabilities
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
