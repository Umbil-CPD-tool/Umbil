alter table public.teaching_feedback_forms
  add column if not exists custom_questions text[] not null default '{}';
