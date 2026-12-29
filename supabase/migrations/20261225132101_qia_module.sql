-- Quality Improvement Activity (QIA): two-cycle PDSA projects for appraisal.
-- Idempotent. Safe to re-run. Does not drop existing data.

create table if not exists public.qia_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  template_key text not null default 'custom',
  status text not null default 'planning',
  role_label text,
  problem text,
  smart_aim text,
  metric_config jsonb not null default '{}'::jsonb,
  target_sample_size integer not null default 10,
  intervention_details jsonb not null default '{}'::jsonb,
  reflection jsonb not null default '{}'::jsonb,
  consent_shared boolean not null default false,
  consent_at timestamptz,
  consent_version text,
  current_step integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint qia_projects_status_check check (
    status in ('planning', 'baseline', 'intervention', 'remeasurement', 'completed')
  ),
  constraint qia_projects_template_check check (
    template_key in ('referral_writer', 'clinical_query', 'custom')
  ),
  constraint qia_projects_title_check check (char_length(btrim(title)) between 1 and 160),
  constraint qia_projects_role_check check (
    role_label is null or char_length(btrim(role_label)) between 1 and 80
  ),
  constraint qia_projects_problem_check check (problem is null or char_length(problem) <= 4000),
  constraint qia_projects_aim_check check (smart_aim is null or char_length(smart_aim) <= 4000),
  constraint qia_projects_sample_check check (target_sample_size between 1 and 200),
  constraint qia_projects_step_check check (current_step between 1 and 7)
);

create table if not exists public.qia_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.qia_projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle text not null,
  case_number integer not null,
  value_numeric numeric not null,
  secondary_value numeric,
  category_label text,
  note text,
  logged_at timestamptz not null default now(),
  constraint qia_entries_cycle_check check (cycle in ('baseline', 'post')),
  constraint qia_entries_value_check check (value_numeric >= 0),
  constraint qia_entries_secondary_check check (secondary_value is null or secondary_value >= 0),
  constraint qia_entries_case_check check (case_number >= 1),
  constraint qia_entries_note_check check (note is null or char_length(note) <= 500),
  constraint qia_entries_category_check check (
    category_label is null or char_length(btrim(category_label)) between 1 and 80
  ),
  constraint qia_entries_project_cycle_case_key unique (project_id, cycle, case_number)
);

-- Strictly anonymised aggregate snapshot. No user_id, email, name, notes, or reflections.
create table if not exists public.qia_anonymised_impact (
  id uuid primary key default gen_random_uuid(),
  source_hash text not null unique,
  template_key text not null,
  role_label text,
  baseline_n integer not null,
  post_n integer not null,
  baseline_mean numeric,
  post_mean numeric,
  pct_change numeric,
  metric_unit text,
  consent_version text not null,
  created_at timestamptz not null default now(),
  constraint qia_anonymised_impact_template_check check (
    template_key in ('referral_writer', 'clinical_query')
  ),
  constraint qia_anonymised_impact_n_check check (baseline_n >= 0 and post_n >= 0),
  constraint qia_anonymised_impact_role_check check (
    role_label is null or char_length(btrim(role_label)) between 1 and 80
  ),
  constraint qia_anonymised_impact_unit_check check (
    metric_unit is null or char_length(metric_unit) <= 40
  )
);

create index if not exists qia_projects_user_id_idx
  on public.qia_projects (user_id, created_at desc);

create index if not exists qia_entries_project_cycle_idx
  on public.qia_entries (project_id, cycle, case_number);

create index if not exists qia_entries_user_id_idx
  on public.qia_entries (user_id);

create index if not exists qia_anonymised_impact_template_idx
  on public.qia_anonymised_impact (template_key, created_at desc);

alter table public.qia_projects enable row level security;
alter table public.qia_entries enable row level security;
alter table public.qia_anonymised_impact enable row level security;

revoke all on table public.qia_projects from anon, authenticated;
revoke all on table public.qia_entries from anon, authenticated;
revoke all on table public.qia_anonymised_impact from anon, authenticated;

grant select, insert, update, delete on table public.qia_projects to authenticated;
grant select, insert, update, delete on table public.qia_entries to authenticated;
grant select on table public.qia_anonymised_impact to authenticated;
grant all on table public.qia_projects to service_role;
grant all on table public.qia_entries to service_role;
grant all on table public.qia_anonymised_impact to service_role;

drop policy if exists "Clinicians can view own QIA projects" on public.qia_projects;
drop policy if exists "Clinicians can create own QIA projects" on public.qia_projects;
drop policy if exists "Clinicians can update own QIA projects" on public.qia_projects;
drop policy if exists "Clinicians can delete own QIA projects" on public.qia_projects;
drop policy if exists "Clinicians can view own QIA entries" on public.qia_entries;
drop policy if exists "Clinicians can create own QIA entries" on public.qia_entries;
drop policy if exists "Clinicians can update own QIA entries" on public.qia_entries;
drop policy if exists "Clinicians can delete own QIA entries" on public.qia_entries;
drop policy if exists "Admins can read anonymised QIA impact" on public.qia_anonymised_impact;

create policy "Clinicians can view own QIA projects"
  on public.qia_projects
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Clinicians can create own QIA projects"
  on public.qia_projects
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Clinicians can update own QIA projects"
  on public.qia_projects
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Clinicians can delete own QIA projects"
  on public.qia_projects
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Clinicians can view own QIA entries"
  on public.qia_entries
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Clinicians can create own QIA entries"
  on public.qia_entries
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.qia_projects
      where qia_projects.id = qia_entries.project_id
        and qia_projects.user_id = (select auth.uid())
    )
  );

create policy "Clinicians can update own QIA entries"
  on public.qia_entries
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.qia_projects
      where qia_projects.id = qia_entries.project_id
        and qia_projects.user_id = (select auth.uid())
    )
  );

create policy "Clinicians can delete own QIA entries"
  on public.qia_entries
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Writes to anonymised impact go through the service-role consent API.
-- Admins may read aggregates. Ordinary clinicians cannot.
create policy "Admins can read anonymised QIA impact"
  on public.qia_anonymised_impact
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.is_admin is true
    )
  );
