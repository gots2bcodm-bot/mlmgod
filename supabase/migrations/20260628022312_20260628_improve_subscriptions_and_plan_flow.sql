/*
# Improve Subscriptions and Plan Flow

## Problems
1. Users can access dashboard without completing payment
2. No proper subscription status tracking
3. No webhook event storage
4. No proper plan activation flow

## Solutions
1. Add webhook_events table for payment webhooks
2. Add subscription status tracking with helper functions
3. Add plan activation function
4. Update subscriptions table with more fields
*/

-- ── 1. ADD WEBHOOK EVENTS TABLE ──
CREATE TABLE IF NOT EXISTS webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway text NOT NULL,
  event_type text NOT NULL,
  event_id text,
  payload jsonb NOT NULL,
  processed boolean DEFAULT false,
  processed_at timestamptz,
  error text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_all_webhooks" ON webhook_events
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'admin'))
  );

-- ── 2. UPDATE SUBSCRIPTIONS TABLE ──
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS gateway_transaction_id text;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS gateway_subscription_id text;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean DEFAULT false;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS canceled_at timestamptz;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS trial_end timestamptz;

-- ── 3. ADD PLAN ORDERS COLUMNS ──
ALTER TABLE plan_orders ADD COLUMN IF NOT EXISTS gateway text;
ALTER TABLE plan_orders ADD COLUMN IF NOT EXISTS gateway_transaction_id text;
ALTER TABLE plan_orders ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}';

-- ── 4. CREATE FUNCTION TO ACTIVATE PLAN AFTER PAYMENT ──
CREATE OR REPLACE FUNCTION public.activate_user_plan(
  p_user_id uuid,
  p_plan_slug text,
  p_gateway text,
  p_transaction_id text DEFAULT NULL,
  p_amount numeric DEFAULT NULL,
  p_currency text DEFAULT 'PEN'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  v_plan record;
  v_subscription_id uuid;
  v_now timestamptz := now();
  v_period_end timestamptz;
BEGIN
  -- Get plan details
  SELECT * INTO v_plan FROM plans WHERE slug = p_plan_slug AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Plan no encontrado');
  END IF;

  -- Calculate period end (1 month from now for paid plans)
  IF v_plan.is_free OR v_plan.price = 0 THEN
    v_period_end := NULL;
  ELSE
    v_period_end := v_now + interval '1 month';
  END IF;

  -- Update user profile
  UPDATE profiles 
  SET 
    plan = p_plan_slug,
    updated_at = v_now
  WHERE id = p_user_id;

  -- Create or update subscription
  INSERT INTO subscriptions (
    user_id, plan_slug, status, 
    current_period_start, current_period_end,
    gateway, gateway_transaction_id,
    amount, currency,
    cancel_at_period_end
  ) VALUES (
    p_user_id, p_plan_slug, 'active',
    v_now, v_period_end,
    p_gateway, p_transaction_id,
    p_amount, p_currency,
    false
  )
  ON CONFLICT (user_id) DO UPDATE SET
    plan_slug = p_plan_slug,
    status = 'active',
    current_period_start = v_now,
    current_period_end = v_period_end,
    gateway = p_gateway,
    gateway_transaction_id = p_transaction_id,
    amount = COALESCE(p_amount, subscriptions.amount),
    currency = COALESCE(p_currency, subscriptions.currency),
    cancel_at_period_end = false,
    canceled_at = NULL,
    updated_at = v_now
  RETURNING id INTO v_subscription_id;

  -- Create transaction record
  INSERT INTO transactions (
    user_id, plan_slug, amount, currency, gateway,
    transaction_id, status
  ) VALUES (
    p_user_id, p_plan_slug,
    COALESCE(p_amount, v_plan.price),
    COALESCE(p_currency, v_plan.currency),
    p_gateway,
    p_transaction_id,
    'completed'
  );

  -- Create notification
  INSERT INTO notifications (user_id, title, message, type)
  VALUES (
    p_user_id,
    'Plan activado',
    CASE WHEN v_plan.is_free 
      THEN 'Tu plan gratuito ha sido activado.'
      ELSE 'Tu plan ' || v_plan.name || ' ha sido activado. Gracias por tu pago.'
    END,
    'success'
  )
  ON CONFLICT DO NOTHING;

  RETURN json_build_object(
    'success', true,
    'subscription_id', v_subscription_id,
    'plan_slug', p_plan_slug,
    'period_end', v_period_end
  );
END;
$$;

-- ── 5. CREATE FUNCTION TO CHECK SUBSCRIPTION STATUS ──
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

  -- Get plan info
  SELECT * INTO v_plan FROM plans WHERE slug = v_profile.plan;
  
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
    IF v_profile.plan = 'inicio' OR v_profile.plan = 'free' THEN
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
    'plan_slug', v_profile.plan,
    'plan_name', v_plan.name,
    'is_free', v_plan.is_free OR v_plan.price = 0,
    'period_end', v_period_end,
    'cancel_at_end', v_cancel_at_end
  );
END;
$$;

-- ── 6. CREATE FUNCTION TO CANCEL SUBSCRIPTION ──
CREATE OR REPLACE FUNCTION public.cancel_user_subscription(
  p_user_id uuid,
  p_immediately boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  v_subscription record;
  v_free_plan text;
BEGIN
  -- Get current subscription
  SELECT * INTO v_subscription 
  FROM subscriptions 
  WHERE user_id = p_user_id AND status = 'active'
  ORDER BY created_at DESC 
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'No tienes una suscripcion activa');
  END IF;

  -- Find free plan
  SELECT slug INTO v_free_plan FROM plans WHERE is_free = true OR price = 0 LIMIT 1;
  v_free_plan := COALESCE(v_free_plan, 'free');

  IF p_immediately THEN
    -- Cancel immediately
    UPDATE subscriptions 
    SET 
      status = 'canceled',
      canceled_at = now(),
      cancel_at_period_end = true,
      updated_at = now()
    WHERE id = v_subscription.id;

    -- Downgrade to free
    UPDATE profiles 
    SET plan = v_free_plan, updated_at = now()
    WHERE id = p_user_id;

    -- Create notification
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (
      p_user_id,
      'Suscripcion cancelada',
      'Tu suscripcion ha sido cancelada. Tu cuenta ahora usa el plan gratuito.',
      'info'
    );
  ELSE
    -- Cancel at period end
    UPDATE subscriptions 
    SET 
      cancel_at_period_end = true,
      updated_at = now()
    WHERE id = v_subscription.id;

    -- Create notification
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (
      p_user_id,
      'Cancelacion programada',
      'Tu suscripcion se cancelara al final del periodo actual. Puedes seguir usando todas las funciones hasta entonces.',
      'info'
    );
  END IF;

  RETURN json_build_object(
    'success', true,
    'canceled_immediately', p_immediately,
    'free_plan_slug', v_free_plan
  );
END;
$$;

-- ── 7. SEED INITIAL DATA FOR EXISTING USER ──
DO $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id FROM profiles WHERE role = 'super_admin' LIMIT 1;
  
  IF v_user_id IS NOT NULL THEN
    -- Create subscription for elite plan
    INSERT INTO subscriptions (
      user_id, plan_slug, status,
      current_period_start, current_period_end,
      gateway, amount, currency
    )
    VALUES (
      v_user_id, 'elite', 'active',
      now(), now() + interval '1 month',
      'admin', 799, 'PEN'
    )
    ON CONFLICT (user_id) DO UPDATE SET
      plan_slug = 'elite',
      status = 'active',
      current_period_start = now(),
      current_period_end = now() + interval '1 month',
      updated_at = now();
  END IF;
END $$;