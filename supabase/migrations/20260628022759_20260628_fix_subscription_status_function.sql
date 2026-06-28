/*
# Fix check_subscription_status function - cast mlm_plan to text
*/

CREATE OR REPLACE FUNCTION public.check_subscription_status(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  v_profile record;
  v_subscription record;
  v_plan record;
  v_status text;
  v_is_active boolean;
  v_needs_payment boolean;
  v_period_end timestamptz;
  v_cancel_at_end boolean;
BEGIN
  -- Get user profile
  SELECT * INTO v_profile FROM profiles WHERE id = p_user_id;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Usuario no encontrado');
  END IF;

  -- Get plan info (cast plan to text for comparison)
  SELECT * INTO v_plan FROM plans WHERE slug = v_profile.plan::text;
  
  -- Get latest subscription
  SELECT * INTO v_subscription 
  FROM subscriptions 
  WHERE user_id = p_user_id
  ORDER BY created_at DESC 
  LIMIT 1;

  -- Initialize defaults
  v_period_end := NULL;
  v_cancel_at_end := false;

  -- Determine status
  IF v_plan.is_free OR v_plan.price = 0 THEN
    v_status := 'active';
    v_is_active := true;
    v_needs_payment := false;
  ELSIF v_subscription IS NULL THEN
    -- No subscription record - check profile plan
    IF v_profile.plan::text = 'inicio' OR v_profile.plan::text = 'free' THEN
      v_status := 'active';
      v_is_active := true;
      v_needs_payment := false;
    ELSE
      v_status := 'no_subscription';
      v_is_active := false;
      v_needs_payment := true;
    END IF;
  ELSIF v_subscription.status = 'active' THEN
    v_period_end := v_subscription.current_period_end;
    v_cancel_at_end := v_subscription.cancel_at_period_end;
    
    IF v_subscription.current_period_end < now() THEN
      v_status := 'expired';
      v_is_active := false;
      v_needs_payment := true;
    ELSIF v_subscription.cancel_at_period_end THEN
      v_status := 'canceling';
      v_is_active := true;
      v_needs_payment := false;
    ELSE
      v_status := 'active';
      v_is_active := true;
      v_needs_payment := false;
    END IF;
  ELSE
    v_status := v_subscription.status;
    v_is_active := false;
    v_needs_payment := true;
  END IF;

  RETURN json_build_object(
    'success', true,
    'status', v_status,
    'is_active', v_is_active,
    'needs_payment', v_needs_payment,
    'plan_slug', v_profile.plan::text,
    'plan_name', v_plan.name,
    'is_free', v_plan.is_free OR v_plan.price = 0,
    'period_end', v_period_end,
    'cancel_at_end', v_cancel_at_end
  );
END;
$$;