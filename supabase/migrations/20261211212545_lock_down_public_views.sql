-- Close public access to admin and user views left over from Looker Studio.
-- The engagement page calls service-role RPCs (analytics_engagement_payload and
-- the other analytics_* functions). Those functions do not read these views, and
-- service_role keeps its existing grants.

revoke all privileges on table
  public.v_users,
  public.umbil_admin_dashboard,
  public.weekly_analytics_summary,
  public.analytics_user_activity,
  public.analytics_daily_questions,
  public.analytics_daily_traffic,
  public.analytics_user_retention,
  public.chunks_by_document,
  public.top_level_sections
from anon, authenticated;

-- Retired Google Data Studio connection. It could read emails, CPD text, and analytics.
revoke select on table public.v_users from looker_readonly;
revoke select on table public.app_analytics from looker_readonly;
revoke select on table public.cpd_entries from looker_readonly;
revoke select on table auth.users from looker_readonly;

drop policy if exists "Allow looker_readonly to read all" on public.app_analytics;

-- Invoker views honour the querying role. service_role still bypasses row security.
alter view public.v_users set (security_invoker = true);
alter view public.umbil_admin_dashboard set (security_invoker = true);
alter view public.weekly_analytics_summary set (security_invoker = true);
alter view public.analytics_user_activity set (security_invoker = true);
alter view public.analytics_daily_questions set (security_invoker = true);
alter view public.analytics_daily_traffic set (security_invoker = true);
alter view public.analytics_user_retention set (security_invoker = true);
alter view public.chunks_by_document set (security_invoker = true);
alter view public.top_level_sections set (security_invoker = true);

-- Stop a signed-in user writing a CPD row, or moving a row, onto someone else's id.
alter policy "Enable insert access for authenticated user"
  on public.cpd_entries
  with check ((select auth.uid()) = user_id);

alter policy "Update own profile"
  on public.profiles
  with check ((select auth.uid()) = id);

alter policy "Doctors can update own surveys"
  on public.psq_surveys
  with check ((select auth.uid()) = user_id);

alter policy "Users can update their own drafts"
  on public.tool_drafts
  with check ((select auth.uid()) = user_id);

alter policy "Users can update own usage"
  on public.usage_tracking
  with check ((select auth.uid()) = user_id);

alter policy "Users can submit reports"
  on public.content_reports
  with check (user_id is null or user_id = (select auth.uid()));

-- Event trigger still runs as its owner. Clients must not call it via the Data API.
revoke all on function public.rls_auto_enable() from public;
revoke all on function public.rls_auto_enable() from anon;
revoke all on function public.rls_auto_enable() from authenticated;

alter function public.protect_profile_billing_fields() set search_path = public, extensions;
alter function public.match_docs(query_embedding vector, match_threshold double precision, match_count integer) set search_path = public, extensions;
alter function public.match_docs(query_embedding vector, match_threshold double precision, match_count integer, query_text text) set search_path = public, extensions;
alter function public.match_knowledge_base_chunks(query_embedding vector, match_threshold double precision, match_count integer) set search_path = public, extensions;
alter function public.hybrid_search_chunks(query_embedding vector, filter_source text, filter_chunk_types text[], filter_header_contains text, match_threshold double precision, match_count integer) set search_path = public, extensions;
alter function public.update_updated_at_column() set search_path = public, extensions;
alter function public.get_user_conversations() set search_path = public, extensions;
alter function public.check_student_pro_status() set search_path = public, extensions;
alter function public.analytics_grade_bucket(grade text) set search_path = public, extensions;
alter function public.analytics_ask_style(metadata jsonb) set search_path = public, extensions;
