-- A short portrait of how the clinician likes to work, rewritten only when their notes change.
-- Topics on each chat note let a later question find that work even when the words differ.

CREATE TABLE public.clinician_portraits (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL,
  fingerprint text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinician_portraits_body_len CHECK (char_length(body) BETWEEN 10 AND 600),
  CONSTRAINT clinician_portraits_status_check CHECK (status IN ('active', 'dismissed'))
);

COMMENT ON TABLE public.clinician_portraits IS
  'How this clinician likes to work. Delivery and depth only, not clinical facts.';

ALTER TABLE public.clinician_portraits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.clinician_portraits FROM PUBLIC, anon;
GRANT SELECT, UPDATE ON public.clinician_portraits TO authenticated;
GRANT ALL ON public.clinician_portraits TO service_role;

CREATE POLICY clinician_portraits_select_own
  ON public.clinician_portraits
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY clinician_portraits_update_own
  ON public.clinician_portraits
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

ALTER TABLE public.conversation_notes
  ADD COLUMN IF NOT EXISTS topics text;

ALTER TABLE public.conversation_notes
  DROP CONSTRAINT IF EXISTS conversation_notes_topics_len;

ALTER TABLE public.conversation_notes
  ADD CONSTRAINT conversation_notes_topics_len
  CHECK (topics IS NULL OR char_length(topics) BETWEEN 1 AND 300);
