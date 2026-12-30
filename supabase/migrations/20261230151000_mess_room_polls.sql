-- Umbil Mess Room v1.1: Quick Clinical Polls ("Ask the Mess")
-- Strictly additive & idempotent. Only extends mess_posts and adds mess_poll_votes.

alter table public.mess_posts
  add column if not exists poll_options jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'mess_posts_poll_options_check'
  ) then
    alter table public.mess_posts
      add constraint mess_posts_poll_options_check check (
        poll_options is null
        or (
          jsonb_typeof(poll_options) = 'array'
          and jsonb_array_length(poll_options) between 2 and 4
        )
      );
  end if;
end $$;

create table if not exists public.mess_poll_votes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.mess_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  option_index integer not null,
  created_at timestamptz not null default now(),
  constraint mess_poll_votes_option_index_check check (option_index between 0 and 3),
  constraint mess_poll_votes_unique_user_post unique (post_id, user_id)
);

create index if not exists mess_poll_votes_post_idx
  on public.mess_poll_votes (post_id, option_index);

create index if not exists mess_poll_votes_user_idx
  on public.mess_poll_votes (user_id, created_at desc);

alter table public.mess_poll_votes enable row level security;

revoke all on table public.mess_poll_votes from anon, authenticated;
grant select on table public.mess_poll_votes to authenticated;
grant all on table public.mess_poll_votes to service_role;

drop policy if exists "Clinicians can view own poll votes" on public.mess_poll_votes;

create policy "Clinicians can view own poll votes"
  on public.mess_poll_votes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
