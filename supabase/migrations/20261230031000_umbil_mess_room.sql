-- Umbil Mess Room: clinician community profiles, discussions, journal club,
-- collaboration calls, mutual connections, 1:1 colleague messages, and moderation reports.
-- Strictly additive & idempotent. Does not alter any existing tables or RLS policies.

-- 1. Opt-in Mess Room clinician profiles (keeps public.profiles 100% private)
create table if not exists public.mess_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null,
  display_name text not null,
  grade text,
  specialty text,
  workplace_setting text,
  nation text,
  institution text,
  bio text,
  interests text[] not null default '{}',
  open_to_collaborate boolean not null default false,
  collaboration_areas text[] not null default '{}',
  orcid_url text,
  scholar_url text,
  verified_badge text,
  avatar_color text not null default '#1fb8cd',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mess_profiles_handle_check check (
    handle ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$'
  ),
  constraint mess_profiles_display_name_check check (
    char_length(btrim(display_name)) between 1 and 80
  ),
  constraint mess_profiles_grade_check check (
    grade is null or char_length(btrim(grade)) between 1 and 80
  ),
  constraint mess_profiles_specialty_check check (
    specialty is null or char_length(btrim(specialty)) between 1 and 80
  ),
  constraint mess_profiles_workplace_check check (
    workplace_setting is null or char_length(btrim(workplace_setting)) between 1 and 80
  ),
  constraint mess_profiles_nation_check check (
    nation is null or char_length(btrim(nation)) between 1 and 40
  ),
  constraint mess_profiles_institution_check check (
    institution is null or char_length(btrim(institution)) <= 120
  ),
  constraint mess_profiles_bio_check check (
    bio is null or char_length(bio) <= 320
  ),
  constraint mess_profiles_orcid_check check (
    orcid_url is null or (orcid_url ~* '^https://' and char_length(orcid_url) <= 255)
  ),
  constraint mess_profiles_scholar_check check (
    scholar_url is null or (scholar_url ~* '^https://' and char_length(scholar_url) <= 255)
  ),
  constraint mess_profiles_verified_badge_check check (
    verified_badge is null or verified_badge in ('nhs', 'academic')
  ),
  constraint mess_profiles_avatar_color_check check (
    avatar_color ~ '^#[0-9a-fA-F]{6}$'
  )
);

create unique index if not exists mess_profiles_handle_lower_uidx
  on public.mess_profiles (lower(handle));

create index if not exists mess_profiles_specialty_idx
  on public.mess_profiles (specialty)
  where specialty is not null;

create index if not exists mess_profiles_open_collab_idx
  on public.mess_profiles (updated_at desc)
  where open_to_collaborate = true;

create index if not exists mess_profiles_interests_gin_idx
  on public.mess_profiles using gin (interests);

-- 2. Mess Room posts (Discussion, Journal Club, Collaboration Call, Clinical Pearl)
create table if not exists public.mess_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users (id) on delete cascade,
  post_type text not null default 'discussion',
  channel text not null default 'general-practice',
  title text not null,
  body text not null,
  paper_url text,
  paper_title text,
  paper_journal text,
  paper_year integer,
  paper_takeaway text,
  collab_type text,
  collab_commitment text,
  collab_status text not null default 'open',
  tags text[] not null default '{}',
  helpful_count integer not null default 0,
  reply_count integer not null default 0,
  is_pinned boolean not null default false,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mess_posts_type_check check (
    post_type in ('discussion', 'journal_club', 'collaboration', 'pearl')
  ),
  constraint mess_posts_channel_check check (
    channel in (
      'general-practice',
      'acute-medicine',
      'surgery-anaesthetics',
      'paeds-og',
      'psychiatry',
      'med-ed-training',
      'research-qia',
      'digital-health-ai'
    )
  ),
  constraint mess_posts_title_check check (
    char_length(btrim(title)) between 3 and 180
  ),
  constraint mess_posts_body_check check (
    char_length(btrim(body)) between 10 and 6000
  ),
  constraint mess_posts_paper_url_check check (
    paper_url is null or (paper_url ~* '^https?://' and char_length(paper_url) <= 500)
  ),
  constraint mess_posts_paper_title_check check (
    paper_title is null or char_length(paper_title) <= 240
  ),
  constraint mess_posts_paper_journal_check check (
    paper_journal is null or char_length(paper_journal) <= 140
  ),
  constraint mess_posts_paper_year_check check (
    paper_year is null or paper_year between 1900 and 2100
  ),
  constraint mess_posts_paper_takeaway_check check (
    paper_takeaway is null or char_length(paper_takeaway) <= 600
  ),
  constraint mess_posts_collab_type_check check (
    collab_type is null or collab_type in (
      'audit_qia',
      'research',
      'case_report',
      'teaching',
      'digital_innovation'
    )
  ),
  constraint mess_posts_collab_commitment_check check (
    collab_commitment is null or char_length(collab_commitment) <= 120
  ),
  constraint mess_posts_collab_status_check check (
    collab_status in ('open', 'filled')
  ),
  constraint mess_posts_helpful_count_check check (helpful_count >= 0),
  constraint mess_posts_reply_count_check check (reply_count >= 0)
);

create index if not exists mess_posts_feed_idx
  on public.mess_posts (is_pinned desc, created_at desc)
  where is_hidden = false;

create index if not exists mess_posts_channel_idx
  on public.mess_posts (channel, created_at desc)
  where is_hidden = false;

create index if not exists mess_posts_type_idx
  on public.mess_posts (post_type, created_at desc)
  where is_hidden = false;

create index if not exists mess_posts_author_idx
  on public.mess_posts (author_id, created_at desc);

create index if not exists mess_posts_tags_gin_idx
  on public.mess_posts using gin (tags);

-- 3. Mess Room comments (1-level nested discussion replies)
create table if not exists public.mess_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.mess_posts (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  parent_comment_id uuid references public.mess_comments (id) on delete cascade,
  body text not null,
  helpful_count integer not null default 0,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mess_comments_body_check check (
    char_length(btrim(body)) between 1 and 3000
  ),
  constraint mess_comments_helpful_count_check check (helpful_count >= 0)
);

create index if not exists mess_comments_post_created_idx
  on public.mess_comments (post_id, created_at asc)
  where is_hidden = false;

create index if not exists mess_comments_parent_idx
  on public.mess_comments (parent_comment_id)
  where parent_comment_id is not null;

create index if not exists mess_comments_author_idx
  on public.mess_comments (author_id, created_at desc);

-- 4. Helpful endorsements & saved bookmarks
create table if not exists public.mess_reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  kind text not null,
  created_at timestamptz not null default now(),
  constraint mess_reactions_target_type_check check (target_type in ('post', 'comment')),
  constraint mess_reactions_kind_check check (kind in ('helpful', 'bookmark')),
  constraint mess_reactions_unique_key unique (user_id, target_type, target_id, kind)
);

create index if not exists mess_reactions_target_idx
  on public.mess_reactions (target_type, target_id, kind);

create index if not exists mess_reactions_user_kind_idx
  on public.mess_reactions (user_id, kind, created_at desc);

-- 5. Mutual clinician connections
create table if not exists public.mess_connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mess_connections_no_self_check check (requester_id <> recipient_id),
  constraint mess_connections_status_check check (status in ('pending', 'accepted', 'declined')),
  constraint mess_connections_note_check check (note is null or char_length(note) <= 280)
);

create unique index if not exists mess_connections_pair_uidx
  on public.mess_connections (
    least(requester_id, recipient_id),
    greatest(requester_id, recipient_id)
  );

create index if not exists mess_connections_recipient_status_idx
  on public.mess_connections (recipient_id, status, updated_at desc);

create index if not exists mess_connections_requester_status_idx
  on public.mess_connections (requester_id, status, updated_at desc);

-- 6. Lightweight 1:1 colleague messages (accepted connections only)
create table if not exists public.mess_messages (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.mess_connections (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint mess_messages_body_check check (
    char_length(btrim(body)) between 1 and 2000
  )
);

create index if not exists mess_messages_connection_created_idx
  on public.mess_messages (connection_id, created_at desc);

create index if not exists mess_messages_unread_idx
  on public.mess_messages (connection_id, sender_id)
  where read_at is null;

-- 7. Moderation reports
create table if not exists public.mess_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  constraint mess_reports_target_type_check check (target_type in ('post', 'comment', 'profile')),
  constraint mess_reports_reason_check check (reason in ('pii', 'conduct', 'spam', 'misinformation', 'other')),
  constraint mess_reports_details_check check (details is null or char_length(details) <= 1000),
  constraint mess_reports_status_check check (status in ('open', 'reviewed', 'dismissed'))
);

create index if not exists mess_reports_status_idx
  on public.mess_reports (status, created_at desc);

-- Enable RLS on every Mess Room table
alter table public.mess_profiles enable row level security;
alter table public.mess_posts enable row level security;
alter table public.mess_comments enable row level security;
alter table public.mess_reactions enable row level security;
alter table public.mess_connections enable row level security;
alter table public.mess_messages enable row level security;
alter table public.mess_reports enable row level security;

-- Lock down default grants: no anon access; authenticated gets read-only (scoped by RLS),
-- while all writes flow through validated Next.js API routes using service_role.
revoke all on table public.mess_profiles from anon, authenticated;
revoke all on table public.mess_posts from anon, authenticated;
revoke all on table public.mess_comments from anon, authenticated;
revoke all on table public.mess_reactions from anon, authenticated;
revoke all on table public.mess_connections from anon, authenticated;
revoke all on table public.mess_messages from anon, authenticated;
revoke all on table public.mess_reports from anon, authenticated;

grant select on table public.mess_profiles to authenticated;
grant select on table public.mess_posts to authenticated;
grant select on table public.mess_comments to authenticated;
grant select on table public.mess_reactions to authenticated;
grant select on table public.mess_connections to authenticated;
grant select on table public.mess_messages to authenticated;
grant select on table public.mess_reports to authenticated;

grant all on table public.mess_profiles to service_role;
grant all on table public.mess_posts to service_role;
grant all on table public.mess_comments to service_role;
grant all on table public.mess_reactions to service_role;
grant all on table public.mess_connections to service_role;
grant all on table public.mess_messages to service_role;
grant all on table public.mess_reports to service_role;

-- Idempotent RLS Policies
drop policy if exists "Signed-in clinicians can view Mess Room profiles" on public.mess_profiles;
drop policy if exists "Signed-in clinicians can view visible Mess Room posts" on public.mess_posts;
drop policy if exists "Signed-in clinicians can view visible Mess Room comments" on public.mess_comments;
drop policy if exists "Clinicians can view own Mess Room reactions" on public.mess_reactions;
drop policy if exists "Clinicians can view own Mess Room connections" on public.mess_connections;
drop policy if exists "Accepted connections can view Mess Room messages" on public.mess_messages;
drop policy if exists "Reporters and admins can view Mess Room reports" on public.mess_reports;

create policy "Signed-in clinicians can view Mess Room profiles"
  on public.mess_profiles
  for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "Signed-in clinicians can view visible Mess Room posts"
  on public.mess_posts
  for select
  to authenticated
  using (
    is_hidden = false
    or author_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.is_admin = true
    )
  );

create policy "Signed-in clinicians can view visible Mess Room comments"
  on public.mess_comments
  for select
  to authenticated
  using (
    is_hidden = false
    or author_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.is_admin = true
    )
  );

create policy "Clinicians can view own Mess Room reactions"
  on public.mess_reactions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Clinicians can view own Mess Room connections"
  on public.mess_connections
  for select
  to authenticated
  using (
    (select auth.uid()) = requester_id
    or (select auth.uid()) = recipient_id
  );

create policy "Accepted connections can view Mess Room messages"
  on public.mess_messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.mess_connections c
      where c.id = mess_messages.connection_id
        and c.status = 'accepted'
        and (
          c.requester_id = (select auth.uid())
          or c.recipient_id = (select auth.uid())
        )
    )
  );

create policy "Reporters and admins can view Mess Room reports"
  on public.mess_reports
  for select
  to authenticated
  using (
    reporter_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.is_admin = true
    )
  );
