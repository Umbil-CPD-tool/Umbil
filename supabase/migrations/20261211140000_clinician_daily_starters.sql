-- One set of suggested questions per clinician per London day.
-- Built from their own past questions, with patient identifiers left out.

CREATE TABLE public.clinician_daily_starters (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  shown_on date NOT NULL,
  prompts jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinician_daily_starters_pkey PRIMARY KEY (user_id, shown_on)
);

COMMENT ON TABLE public.clinician_daily_starters IS
  'Suggested questions for an empty chat. One set per clinician per day. No patient details.';

ALTER TABLE public.clinician_daily_starters ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.clinician_daily_starters FROM PUBLIC, anon;
GRANT SELECT ON public.clinician_daily_starters TO authenticated;
GRANT ALL ON public.clinician_daily_starters TO service_role;

CREATE POLICY clinician_daily_starters_select_own
  ON public.clinician_daily_starters
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
