-- Teaching Feedback: anonymous learner questionnaires for lectures, tutorials
-- and other educational activities. Public reads and inserts go through the
-- service-role API, so anon has no table access.

create table if not exists public.teaching_feedback_forms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  activity_date date not null,
  activity_type text not null,
  status text not null default 'open',
  clinician_reflection text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teaching_feedback_forms_status_check check (status in ('open', 'closed')),
  constraint teaching_feedback_forms_title_check check (char_length(btrim(title)) between 1 and 160),
  constraint teaching_feedback_forms_activity_type_check check (char_length(btrim(activity_type)) between 1 and 80)
);

create table if not exists public.teaching_feedback_responses (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.teaching_feedback_forms (id) on delete cascade,
  answers jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists teaching_feedback_forms_user_id_idx
  on public.teaching_feedback_forms (user_id, created_at desc);

create index if not exists teaching_feedback_responses_form_id_idx
  on public.teaching_feedback_responses (form_id);

alter table public.teaching_feedback_forms enable row level security;
alter table public.teaching_feedback_responses enable row level security;

revoke all on table public.teaching_feedback_forms from anon, authenticated;
revoke all on table public.teaching_feedback_responses from anon, authenticated;

grant select, insert, update, delete on table public.teaching_feedback_forms to authenticated;
grant select on table public.teaching_feedback_responses to authenticated;
grant all on table public.teaching_feedback_forms to service_role;
grant all on table public.teaching_feedback_responses to service_role;

create policy "Educators can view own teaching feedback forms"
  on public.teaching_feedback_forms
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Educators can create own teaching feedback forms"
  on public.teaching_feedback_forms
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Educators can update own teaching feedback forms"
  on public.teaching_feedback_forms
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Educators can delete own teaching feedback forms"
  on public.teaching_feedback_forms
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Educators can view responses to their teaching feedback forms"
  on public.teaching_feedback_responses
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.teaching_feedback_forms
      where teaching_feedback_forms.id = teaching_feedback_responses.form_id
        and teaching_feedback_forms.user_id = (select auth.uid())
    )
  );
