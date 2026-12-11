-- First-question path: remember the browser that asked as a guest, keep the
-- signup grade if a profile row already exists, and count the steps between
-- the signup form and the first logged-in question.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS activation_device_id text;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_activation_device_id_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_activation_device_id_check
  CHECK (
    activation_device_id IS NULL
    OR (
      activation_device_id ~ '^[A-Za-z0-9_-]{8,128}$'
      AND activation_device_id NOT IN ('unknown', 'server-side')
    )
  );

COMMENT ON COLUMN public.profiles.activation_device_id IS
  'Browser id from the ask box (umbil_device_id). Write-once, so guest questions can be tied to the account. Not an ad id.';

CREATE INDEX IF NOT EXISTS profiles_activation_device_id_idx
  ON public.profiles (activation_device_id)
  WHERE activation_device_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS app_analytics_guest_question_device_idx
  ON public.app_analytics ((metadata->>'device_id'))
  WHERE event_type = 'question_asked' AND user_id IS NULL;

CREATE INDEX IF NOT EXISTS app_analytics_activation_events_idx
  ON public.app_analytics (event_type, created_at DESC)
  WHERE event_type IN (
    'signup_form_opened',
    'signup_submitted',
    'signup_verified',
    'welcome_skipped',
    'tour_started',
    'tour_finished',
    'composer_focused',
    'question_blocked'
  );

CREATE OR REPLACE FUNCTION public.protect_activation_device_id()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.activation_device_id IS NOT NULL AND (
    NEW.activation_device_id IN ('unknown', 'server-side')
    OR NEW.activation_device_id !~ '^[A-Za-z0-9_-]{8,128}$'
  ) THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.activation_device_id := OLD.activation_device_id;
    ELSE
      NEW.activation_device_id := NULL;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.activation_device_id IS NOT NULL THEN
    NEW.activation_device_id := OLD.activation_device_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_activation_device_id ON public.profiles;
CREATE TRIGGER protect_activation_device_id
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_activation_device_id();

REVOKE ALL ON FUNCTION public.protect_activation_device_id() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  nation_value text := NULLIF(BTRIM(meta->>'nation'), '');
  setting_value text := NULLIF(BTRIM(meta->>'workplace_setting'), '');
  device_value text := NULLIF(BTRIM(meta->>'activation_device_id'), '');
BEGIN
  IF nation_value IS NOT NULL AND nation_value NOT IN (
    'England', 'Scotland', 'Wales', 'Northern Ireland'
  ) THEN
    nation_value := NULL;
  END IF;

  IF setting_value IS NOT NULL AND setting_value NOT IN (
    'GP / Primary care', 'Hospital', 'Community', 'Medical school', 'Other'
  ) THEN
    setting_value := NULL;
  END IF;

  IF device_value IS NULL
    OR device_value IN ('unknown', 'server-side')
    OR device_value !~ '^[A-Za-z0-9_-]{8,128}$'
  THEN
    device_value := NULL;
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    grade,
    specialty,
    nation,
    workplace_setting,
    activation_device_id
  )
  VALUES (
    NEW.id,
    NEW.email,
    NULLIF(BTRIM(meta->>'full_name'), ''),
    NULLIF(BTRIM(meta->>'grade'), ''),
    NULLIF(BTRIM(meta->>'specialty'), ''),
    nation_value,
    setting_value,
    device_value
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = COALESCE(public.profiles.email, EXCLUDED.email),
    full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
    grade = COALESCE(public.profiles.grade, EXCLUDED.grade),
    specialty = COALESCE(public.profiles.specialty, EXCLUDED.specialty),
    nation = COALESCE(public.profiles.nation, EXCLUDED.nation),
    workplace_setting = COALESCE(public.profiles.workplace_setting, EXCLUDED.workplace_setting),
    activation_device_id = COALESCE(public.profiles.activation_device_id, EXCLUDED.activation_device_id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Signup already collected these fields. Copy them onto profiles that were
-- created blank, so the grade prompt does not block a returning clinician.
UPDATE public.profiles AS p
SET
  full_name = COALESCE(p.full_name, NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), '')),
  grade = COALESCE(p.grade, NULLIF(BTRIM(u.raw_user_meta_data->>'grade'), '')),
  specialty = COALESCE(p.specialty, NULLIF(BTRIM(u.raw_user_meta_data->>'specialty'), '')),
  nation = COALESCE(
    p.nation,
    CASE
      WHEN BTRIM(u.raw_user_meta_data->>'nation') IN (
        'England', 'Scotland', 'Wales', 'Northern Ireland'
      )
      THEN BTRIM(u.raw_user_meta_data->>'nation')
      ELSE NULL
    END
  ),
  workplace_setting = COALESCE(
    p.workplace_setting,
    CASE
      WHEN BTRIM(u.raw_user_meta_data->>'workplace_setting') IN (
        'GP / Primary care', 'Hospital', 'Community', 'Medical school', 'Other'
      )
      THEN BTRIM(u.raw_user_meta_data->>'workplace_setting')
      ELSE NULL
    END
  )
FROM auth.users AS u
WHERE p.id = u.id
  AND (
    (p.full_name IS NULL AND NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), '') IS NOT NULL)
    OR (p.grade IS NULL AND NULLIF(BTRIM(u.raw_user_meta_data->>'grade'), '') IS NOT NULL)
    OR (p.specialty IS NULL AND NULLIF(BTRIM(u.raw_user_meta_data->>'specialty'), '') IS NOT NULL)
    OR (
      p.nation IS NULL
      AND BTRIM(u.raw_user_meta_data->>'nation') IN (
        'England', 'Scotland', 'Wales', 'Northern Ireland'
      )
    )
    OR (
      p.workplace_setting IS NULL
      AND BTRIM(u.raw_user_meta_data->>'workplace_setting') IN (
        'GP / Primary care', 'Hospital', 'Community', 'Medical school', 'Other'
      )
    )
  );

CREATE OR REPLACE FUNCTION public.analytics_activation_funnel()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
WITH events AS (
  SELECT
    a.event_type,
    a.user_id,
    a.created_at,
    NULLIF(BTRIM(a.metadata->>'device_id'), '') AS device_id,
    NULLIF(BTRIM(a.metadata->>'reason'), '') AS reason
  FROM public.app_analytics a
  WHERE a.event_type IN (
    'signup_form_opened',
    'signup_submitted',
    'signup_verified',
    'welcome_skipped',
    'tour_started',
    'tour_finished',
    'composer_focused',
    'question_blocked'
  )
),
linked AS (
  SELECT
    p.id,
    EXISTS (
      SELECT 1
      FROM public.app_analytics q
      WHERE q.event_type = 'question_asked'
        AND q.user_id IS NULL
        AND q.metadata->>'device_id' = p.activation_device_id
    ) AS asked_as_guest,
    NOT EXISTS (
      SELECT 1
      FROM public.app_analytics q
      WHERE q.event_type = 'question_asked'
        AND q.user_id = p.id
    ) AS never_asked_signed_in
  FROM public.profiles p
  WHERE p.activation_device_id IS NOT NULL
)
SELECT jsonb_build_object(
  'tracking_started_at', (SELECT min(created_at) FROM events),
  'signup_form_opened', (SELECT count(*) FROM events WHERE event_type = 'signup_form_opened'),
  'signup_form_devices', (SELECT count(DISTINCT device_id) FROM events WHERE event_type = 'signup_form_opened' AND device_id IS NOT NULL),
  'signup_submitted', (SELECT count(*) FROM events WHERE event_type = 'signup_submitted'),
  'signup_submitted_devices', (SELECT count(DISTINCT device_id) FROM events WHERE event_type = 'signup_submitted' AND device_id IS NOT NULL),
  'signup_verified', (SELECT count(*) FROM events WHERE event_type = 'signup_verified'),
  'signup_verified_devices', (SELECT count(DISTINCT device_id) FROM events WHERE event_type = 'signup_verified' AND device_id IS NOT NULL),
  'signup_verified_users', (SELECT count(DISTINCT user_id) FROM events WHERE event_type = 'signup_verified' AND user_id IS NOT NULL),
  'welcome_skipped', (SELECT count(*) FROM events WHERE event_type = 'welcome_skipped'),
  'welcome_skipped_users', (SELECT count(DISTINCT user_id) FROM events WHERE event_type = 'welcome_skipped' AND user_id IS NOT NULL),
  'tour_started', (SELECT count(*) FROM events WHERE event_type = 'tour_started'),
  'tour_started_users', (SELECT count(DISTINCT user_id) FROM events WHERE event_type = 'tour_started' AND user_id IS NOT NULL),
  'tour_finished', (SELECT count(*) FROM events WHERE event_type = 'tour_finished'),
  'tour_finished_users', (SELECT count(DISTINCT user_id) FROM events WHERE event_type = 'tour_finished' AND user_id IS NOT NULL),
  'composer_focused', (SELECT count(*) FROM events WHERE event_type = 'composer_focused'),
  'composer_focused_people', (
    SELECT count(DISTINCT COALESCE(user_id::text, device_id))
    FROM events
    WHERE event_type = 'composer_focused'
      AND COALESCE(user_id::text, device_id) IS NOT NULL
  ),
  'question_blocked_guest', (SELECT count(*) FROM events WHERE event_type = 'question_blocked' AND reason = 'guest_limit'),
  'question_blocked_guest_people', (
    SELECT count(DISTINCT COALESCE(user_id::text, device_id))
    FROM events
    WHERE event_type = 'question_blocked'
      AND reason = 'guest_limit'
      AND COALESCE(user_id::text, device_id) IS NOT NULL
  ),
  'question_blocked_tour', (SELECT count(*) FROM events WHERE event_type = 'question_blocked' AND reason = 'tour'),
  'question_blocked_tour_people', (
    SELECT count(DISTINCT COALESCE(user_id::text, device_id))
    FROM events
    WHERE event_type = 'question_blocked'
      AND reason = 'tour'
      AND COALESCE(user_id::text, device_id) IS NOT NULL
  ),
  'linked_accounts', (SELECT count(*) FROM linked),
  'linked_guest_questions', (SELECT count(*) FROM linked WHERE asked_as_guest),
  'linked_never_asked', (SELECT count(*) FROM linked WHERE asked_as_guest AND never_asked_signed_in)
);
$$;

REVOKE ALL ON FUNCTION public.analytics_activation_funnel() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.analytics_activation_funnel() TO postgres, service_role;
