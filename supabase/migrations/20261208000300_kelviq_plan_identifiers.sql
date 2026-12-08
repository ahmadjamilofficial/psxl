-- Align stored Kelviq plan identifiers with the live checkout configuration.
UPDATE public.plan_pricing
SET kelviq_plan_id = CASE plan
  WHEN 'investor' THEN 'standard-plan'
  WHEN 'tax_pro' THEN 'pro-plan'
  WHEN 'pro_plus' THEN 'pro-plus'
  WHEN 'free' THEN 'free-plan'
  ELSE kelviq_plan_id
END
WHERE plan IN ('free', 'investor', 'tax_pro', 'pro_plus');

-- Keep webhook entitlement mapping compatible with the corrected Pro Plus identifier.
DO $$
DECLARE
  v_definition text;
  v_old text := 'when ''pro-plus-plan'' then ''pro_plus''';
  v_new text := 'when ''pro-plus'' then ''pro_plus''
    when ''pro-plus-plan'' then ''pro_plus''';
BEGIN
  SELECT pg_get_functiondef('public.process_kelviq_webhook(jsonb, text)'::regprocedure)
    INTO v_definition;
  IF position(v_old in v_definition) > 0
     AND position('when ''pro-plus'' then ''pro_plus''' in v_definition) = 0 THEN
    EXECUTE replace(v_definition, v_old, v_new);
  END IF;
END;
$$;
