/*
# Fix Auth Sync + Create Related Records

## Problems Fixed
1. Users created via auth.users trigger get a profile, but NO mlm_tree entry
2. Users created via auth.users trigger get NO notification_preferences entry
3. Google OAuth users might not sync properly due to missing metadata
4. Admin cannot see all users if RLS policies are incorrect

## Solutions
1. Add AFTER INSERT trigger on profiles to create mlm_tree entry
2. Add AFTER INSERT trigger on profiles to create notification_preferences entry
3. Make handle_new_user more robust for OAuth users
4. Fix RLS policies to ensure admin can see all users
5. Create sync function to fix existing orphan records
*/

-- ── 1. SYNC EXISTING ORPHANS ──
-- Sync profiles without mlm_tree entry
INSERT INTO mlm_tree (user_id, parent_id, position, level)
SELECT p.id, NULL, NULL, 0
FROM profiles p
LEFT JOIN mlm_tree m ON p.id = m.user_id
WHERE m.user_id IS NULL;

-- Sync profiles without notification_preferences entry
INSERT INTO notification_preferences (user_id)
SELECT p.id
FROM profiles p
LEFT JOIN notification_preferences np ON p.id = np.user_id
WHERE np.user_id IS NULL;

-- ── 2. CREATE HELPER FUNCTION FOR MLM TREE ──
CREATE OR REPLACE FUNCTION public.create_mlm_tree_entry()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create mlm_tree entry if not exists
  INSERT INTO mlm_tree (user_id, parent_id, position, level)
  VALUES (NEW.id, NULL, NEW.binary_position, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Create notification_preferences entry if not exists
  INSERT INTO notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- ── 3. ADD TRIGGER ON PROFILES ──
DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;
CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.create_mlm_tree_entry();

-- ── 4. IMPROVE handle_new_user FOR OAUTH USERS ──
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_username text;
  v_full_name text;
  v_plan text;
  v_referral_code text;
  v_sponsor_id uuid;
  v_generated_code text;
  v_counter int;
BEGIN
  -- Extract metadata (works for both normal signup and OAuth)
  v_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'preferred_username',
    split_part(NEW.email, '@', 1)
  );
  
  v_full_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'preferred_username',
    ''
  );
  
  v_plan := COALESCE(NEW.raw_user_meta_data->>'plan', 'inicio');
  v_referral_code := NEW.raw_user_meta_data->>'referral_code';

  -- Generate unique referral code
  v_counter := 1;
  LOOP
    v_generated_code := UPPER(LEFT(v_username, 4)) || LPAD(v_counter::text, 3, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = v_generated_code);
    v_counter := v_counter + 1;
  END LOOP;

  -- Find sponsor by referral code
  IF v_referral_code IS NOT NULL AND v_referral_code != '' THEN
    SELECT id INTO v_sponsor_id FROM public.profiles 
    WHERE UPPER(referral_code) = UPPER(v_referral_code) LIMIT 1;
  END IF;

  -- Insert profile (trigger will create mlm_tree and notification_preferences)
  INSERT INTO public.profiles (
    id, email, username, full_name, plan, referral_code, sponsor_id,
    status, role, rank, email_confirmed, force_password_change
  ) VALUES (
    NEW.id, 
    NEW.email, 
    v_username,
    CASE WHEN v_full_name = '' THEN v_username ELSE v_full_name END,
    v_plan, 
    v_generated_code, 
    v_sponsor_id,
    'active', 
    'user', 
    'bronze',
    NEW.email_confirmed_at IS NOT NULL, 
    false
  )
  ON CONFLICT (id) DO NOTHING;

  -- Welcome notification
  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    NEW.id, 
    '¡Bienvenido a MLM 360!', 
    'Tu cuenta ha sido creada exitosamente. Comienza a construir tu red ahora mismo.', 
    'success'
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'handle_new_user error: %', SQLERRM;
  RETURN NEW;
END;
$$;

-- ── 5. ENSURE TRIGGER EXISTS ON auth.users ──
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ── 6. FIX RLS POLICIES FOR ADMIN USER VISIBILITY ──
-- The current policies use get_my_role() function which requires profile to exist
-- Make sure policies don't cause infinite recursion

-- Drop and recreate admin select policy
DROP POLICY IF EXISTS admin_select_all_profiles ON public.profiles;
CREATE POLICY admin_select_all_profiles ON public.profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'admin', 'inspector'))
  );

-- Drop and recreate admin update policy  
DROP POLICY IF EXISTS admin_update_all_profiles ON public.profiles;
CREATE POLICY admin_update_all_profiles ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'admin'))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'admin'))
  );

-- ── 7. FIX check_user_exists FUNCTION ──
CREATE OR REPLACE FUNCTION public.check_user_exists(p_username text, p_email text)
RETURNS TABLE(username_exists boolean, email_exists boolean)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO public
AS $$
  SELECT 
    EXISTS(SELECT 1 FROM public.profiles WHERE LOWER(username) = LOWER(p_username)) as username_exists,
    EXISTS(SELECT 1 FROM public.profiles WHERE LOWER(email) = LOWER(p_email)) as email_exists;
$$;

-- ── 8. FIX add_referral_direct TO CHECK FOR DUPLICATE EMAILS BEFORE INSERTING ──
CREATE OR REPLACE FUNCTION public.add_referral_direct(
  p_sponsor_id uuid,
  p_full_name text,
  p_email text,
  p_username text,
  p_position text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  v_user_id uuid;
  v_referral_code text;
  v_counter int;
BEGIN
  -- Check email not already used
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = lower(trim(p_email))) THEN
    RETURN json_build_object('success', false, 'error', 'Ya existe un usuario con ese correo electrónico');
  END IF;

  -- Generate unique referral code
  v_counter := 1;
  LOOP
    v_referral_code := UPPER(LEFT(p_username, 4)) || LPAD(v_counter::text, 3, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = v_referral_code);
    v_counter := v_counter + 1;
  END LOOP;

  -- Generate new UUID
  v_user_id := gen_random_uuid();

  -- Insert into auth.users
  INSERT INTO auth.users (
    instance_id, id, aud, role, email,
    encrypted_password, email_confirmed_at, email_change_confirm_status,
    raw_user_meta_data, raw_app_meta_data,
    created_at, updated_at, is_sso_user, is_anonymous
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated', 'authenticated',
    lower(trim(p_email)),
    crypt('Temp123456!', gen_salt('bf')),
    now(), 0,
    jsonb_build_object(
      'username', p_username,
      'full_name', p_full_name,
      'plan', 'inicio'
    ),
    '{}',
    now(), now(), false, false
  );

  -- Insert auth identity
  INSERT INTO auth.identities (
    provider_id, user_id, identity_data, provider,
    last_sign_in_at, created_at, updated_at, id
  ) VALUES (
    v_user_id::text,
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', lower(trim(p_email)),
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(), now(), now(),
    gen_random_uuid()
  );

  -- Update profile set by trigger: assign sponsor + position
  UPDATE public.profiles SET
    sponsor_id = p_sponsor_id,
    binary_position = p_position,
    force_password_change = true,
    referral_code = v_referral_code
  WHERE id = v_user_id;

  RETURN json_build_object('success', true, 'user_id', v_user_id);

EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- ── 9. ADD SYNC FUNCTION FOR ORPHAN FIXING ──
CREATE OR REPLACE FUNCTION public.sync_all_orphan_users()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  v_synced_count int;
  v_mlm_synced int;
  v_notif_synced int;
BEGIN
  -- Sync auth users without profiles
  INSERT INTO profiles (id, email, username, full_name, referral_code, status, role, rank, plan)
  SELECT 
    u.id,
    u.email,
    COALESCE(u.raw_user_meta_data->>'username', split_part(u.email, '@', 1)),
    COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
    UPPER(LEFT(COALESCE(u.raw_user_meta_data->>'username', split_part(u.email, '@', 1)), 4)) || LPAD(((ROW_NUMBER() OVER ())::text), 3, '0'),
    'active',
    'user',
    'bronze',
    'inicio'
  FROM auth.users u
  LEFT JOIN profiles p ON u.id = p.id
  WHERE p.id IS NULL;
  
  GET DIAGNOSTICS v_synced_count = ROW_COUNT;

  -- Sync profiles without mlm_tree
  INSERT INTO mlm_tree (user_id, parent_id, position, level)
  SELECT p.id, NULL, p.binary_position, 0
  FROM profiles p
  LEFT JOIN mlm_tree m ON p.id = m.user_id
  WHERE m.user_id IS NULL;
  
  GET DIAGNOSTICS v_mlm_synced = ROW_COUNT;

  -- Sync profiles without notification_preferences
  INSERT INTO notification_preferences (user_id)
  SELECT p.id
  FROM profiles p
  LEFT JOIN notification_preferences np ON p.id = np.user_id
  WHERE np.user_id IS NULL;
  
  GET DIAGNOSTICS v_notif_synced = ROW_COUNT;

  RETURN json_build_object(
    'success', true,
    'profiles_synced', v_synced_count,
    'mlm_tree_synced', v_mlm_synced,
    'notification_prefs_synced', v_notif_synced
  );
END;
$$;

-- ── 10. RUN SYNC ──
SELECT public.sync_all_orphan_users();