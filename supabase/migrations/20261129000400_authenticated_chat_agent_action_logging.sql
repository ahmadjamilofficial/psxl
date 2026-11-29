-- Record chat agent actions in Operations without a service-role key.
-- The authenticated user can only write events for a chat thread they own.
CREATE OR REPLACE FUNCTION public.record_chat_agent_action(
  p_thread_id UUID,
  p_tool_call_id TEXT,
  p_tool_name TEXT,
  p_input_fields TEXT[] DEFAULT '{}',
  p_completed BOOLEAN DEFAULT FALSE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_org_id UUID;
  v_status TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_thread_id IS NULL
     OR COALESCE(NULLIF(BTRIM(p_tool_call_id), ''), '') = ''
     OR COALESCE(NULLIF(BTRIM(p_tool_name), ''), '') = '' THEN
    RAISE EXCEPTION 'A valid thread, tool call id, and tool name are required';
  END IF;

  SELECT ct.org_id
    INTO v_org_id
    FROM public.chat_threads AS ct
   WHERE ct.id = p_thread_id
     AND ct.user_id = auth.uid();

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Chat thread not found or access denied';
  END IF;

  v_status := CASE WHEN p_completed THEN 'done' ELSE 'pending' END;

  INSERT INTO public.agent_jobs (
    org_id,
    trigger_type,
    trigger_payload,
    status,
    idempotency_key,
    result_summary
  )
  VALUES (
    v_org_id,
    LEFT(p_tool_name, 120),
    jsonb_build_object(
      'thread_id', p_thread_id,
      'tool_name', LEFT(p_tool_name, 120),
      'input_fields', COALESCE(p_input_fields, ARRAY[]::TEXT[])
    ),
    v_status,
    'chat:' || p_thread_id::TEXT || ':' || p_tool_call_id,
    jsonb_build_object(
      'tool_name', LEFT(p_tool_name, 120),
      'outcome', CASE WHEN p_completed THEN 'completed' ELSE 'awaiting_result' END
    )
  )
  ON CONFLICT (idempotency_key) DO UPDATE
    SET status = EXCLUDED.status,
        result_summary = EXCLUDED.result_summary,
        updated_at = NOW()
    WHERE public.agent_jobs.org_id = v_org_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_chat_agent_action(UUID, TEXT, TEXT, TEXT[], BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_chat_agent_action(UUID, TEXT, TEXT, TEXT[], BOOLEAN) FROM anon;
GRANT EXECUTE ON FUNCTION public.record_chat_agent_action(UUID, TEXT, TEXT, TEXT[], BOOLEAN) TO authenticated;
