alter table public.teaching_feedback_forms
  add column if not exists optional_questions text[] not null default '{}';
