# Row-level security inventory

Captured from the London project on 11 December 2026, after `supabase/migrations/20261211212545_lock_down_public_views.sql`.

Every table in `public` has row-level security enabled. This file is the inventory so a new environment can be compared with production. It is not a migration. Do not replay it blindly: several policies already exist only in the remote database and are not created by the files under `supabase/migrations`.

The engagement page does not use these policies. It calls service-role functions, and the service role bypasses row-level security.

## Locked to the service role

RLS is on and there is no client policy, so the Data API cannot read or write these. The service role still can.

`acquisition_touches`, `ai_usage_logs`, `analytics_conversion_baseline`, `analytics_engagement_snapshots`, `api_cache`, `drug_doses`, `drug_red_flags`, `guideline_sources`, `msf_questions`, `official_guidance_entries`, `post_revisions`, `pro_access_notices`.

## Views removed from the public API

`anon` and `authenticated` cannot select:

`v_users`, `umbil_admin_dashboard`, `weekly_analytics_summary`, `analytics_user_activity`, `analytics_daily_questions`, `analytics_daily_traffic`, `analytics_user_retention`, `chunks_by_document`, `top_level_sections`.

Each of those views is `security_invoker`. `v_users` includes email addresses. `service_role` can still select them.

## Client policies

| Table | Policy | Command | Rule |
| --- | --- | --- | --- |
| app_analytics | Allow all inserts | INSERT | public, check true |
| app_analytics | Allow auth users to insert their own events | INSERT | authenticated, `auth.uid() = user_id` |
| chat_history | Users can select own history | SELECT | `auth.uid() = user_id` |
| chat_history | Users can insert own history | INSERT | `auth.uid() = user_id` |
| chat_history | Users can delete own history | DELETE | `auth.uid() = user_id` |
| clinician_daily_starters | select own | SELECT | authenticated, own `user_id` |
| clinician_memories | select, insert, update, delete own | all four | authenticated, own `user_id` |
| clinician_memory_signals | select, update own | SELECT, UPDATE | authenticated, own `user_id` |
| clinician_portraits | select, update own | SELECT, UPDATE | authenticated, own `user_id` |
| content_reports | Users can submit reports | INSERT | authenticated, `user_id` is null or own |
| content_reports | Users can view own reports | SELECT | own `user_id` |
| conversation_notes | select own | SELECT | authenticated, own `user_id` |
| cpd_entries | Enable view access for authenticated user | SELECT | own `user_id` |
| cpd_entries | Enable insert access for authenticated user | INSERT | own `user_id` (tightened 11 Dec 2026) |
| knowledge_base_chunks | Authenticated users can read chunks | SELECT | authenticated, all rows (guidance text, not an account record) |
| knowledge_base_chunks | Service role modify / full access | INSERT, ALL | service role |
| msf_cycles | Anyone can view open cycles | SELECT | `status = open` |
| msf_cycles | Users can manage their own msf cycles | ALL | own `user_id` |
| msf_responses | Anyone can insert msf responses | INSERT | public, check true (open survey) |
| msf_responses | Doctors can read responses for their cycles | SELECT | cycle owned by `auth.uid()` |
| page_visits | Allow public inserts for page visits | INSERT | public, check true |
| pdp_goals | select, insert, delete own | SELECT, INSERT, DELETE | own `user_id` |
| posts | Public read published | SELECT | `status = published` |
| posts | Admins full access | ALL | profile `is_admin` |
| profiles | Read own profile / Users can view own profile | SELECT | `auth.uid() = id` |
| profiles | Upsert own profile | INSERT | `auth.uid() = id` |
| profiles | Update own profile | UPDATE | own id, and the new id must stay own (tightened 11 Dec 2026) |
| psq_responses | Public can submit responses | INSERT | public, check true |
| psq_responses | Doctors can view responses to their surveys | SELECT | survey owned by `auth.uid()` |
| psq_surveys | Doctors can view, create, update, delete own | SELECT, INSERT, UPDATE, DELETE | own `user_id` |
| psq_surveys | Public can view surveys | SELECT | public, all rows |
| tool_drafts | select, insert, update, delete own | all four | own `user_id` |
| teaching_feedback_forms | Educators manage own forms | SELECT, INSERT, UPDATE, DELETE | authenticated, own `user_id` |
| teaching_feedback_responses | Educators can view responses to their teaching feedback forms | SELECT | authenticated, form owned by `auth.uid()` |
| tool_history | select, insert own | SELECT, INSERT | own `user_id` |
| usage_tracking | select, insert, update, and an ALL policy | own rows | own `user_id` |

## Still worth a later pass

- `psq_surveys` “Public can view surveys” is `USING (true)`. Confirm the public survey page needs every column. If it does not, narrow the policy.
- `msf_cycles` “Users can manage their own msf cycles” is `ALL` without a separate `WITH CHECK`. Postgres uses the `USING` expression for the check. Confirm an owner cannot change `user_id`.
- `app_analytics`, `page_visits`, and anonymous PSQ/MSF inserts are public on purpose. Abuse control is the application rate limit, which is still in-memory.
- Teaching Feedback public reads and inserts go through the service-role API. `anon` has no grant on `teaching_feedback_forms` or `teaching_feedback_responses`.
