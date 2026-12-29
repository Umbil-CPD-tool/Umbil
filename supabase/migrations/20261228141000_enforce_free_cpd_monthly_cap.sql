-- Enforce the free monthly learning-log cap in the database so a client insert
-- cannot skip the 1-log/month limit. Teaching-feedback portfolio saves stay exempt.

create or replace function public.enforce_free_cpd_monthly_cap()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  unlimited boolean;
  month_count integer;
  month_start timestamptz;
  month_end timestamptz;
begin
  if new.user_id is null then
    raise exception 'LIMIT_REACHED';
  end if;

  perform pg_advisory_xact_lock(hashtext(new.user_id::text));

  select
    coalesce(p.is_pro, false)
    or coalesce(p.subscription_status, '') in ('active', 'trialing')
  into unlimited
  from public.profiles p
  where p.id = new.user_id;

  if coalesce(unlimited, false) then
    return new;
  end if;

  if coalesce(new.tags, '[]'::jsonb) ? 'Teaching Feedback'
     and coalesce(new.question, '') like 'Teaching Feedback Review%' then
    return new;
  end if;

  month_start := date_trunc('month', now());
  month_end := month_start + interval '1 month';

  select count(*)
    into month_count
  from public.cpd_entries e
  where e.user_id = new.user_id
    and e.timestamp >= month_start
    and e.timestamp < month_end
    and not (
      coalesce(e.tags, '[]'::jsonb) ? 'Teaching Feedback'
      and coalesce(e.question, '') like 'Teaching Feedback Review%'
    );

  if month_count >= 1 then
    raise exception 'LIMIT_REACHED';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_free_cpd_monthly_cap on public.cpd_entries;

create trigger enforce_free_cpd_monthly_cap
before insert on public.cpd_entries
for each row
execute function public.enforce_free_cpd_monthly_cap();

revoke all on function public.enforce_free_cpd_monthly_cap() from public;
revoke all on function public.enforce_free_cpd_monthly_cap() from anon;
grant execute on function public.enforce_free_cpd_monthly_cap() to authenticated, service_role;

-- Keep owner-scoped edits working. Inserts remain available to signed-in users
-- so current production clients keep saving until they move to /api/cpd; the
-- trigger still enforces the monthly cap on every insert path.
drop policy if exists "Users can update own cpd entries" on public.cpd_entries;
create policy "Users can update own cpd entries"
on public.cpd_entries
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own cpd entries" on public.cpd_entries;
create policy "Users can delete own cpd entries"
on public.cpd_entries
for delete
to authenticated
using ((select auth.uid()) = user_id);
