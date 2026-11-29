-- Expose the customer-facing reliability agent in the Operations roster.
-- The catalog row is already seeded by 20261128000100_ai_operations_control_plane.sql.
DROP POLICY IF EXISTS "agent_role_catalog_members_read" ON public.agent_role_catalog;
CREATE POLICY "agent_role_catalog_members_read"
  ON public.agent_role_catalog FOR SELECT
  USING (auth.uid() IS NOT NULL AND role_code IN (
    'ingestion_sync',
    'reconciliation',
    'exception_triage',
    'compliance_audit',
    'reliability_maintenance'
  ));
