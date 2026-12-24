# Umbil security gap analysis

Date: 11 December 2026. Scope: this repository and the production Supabase project in London (`eu-west-2`). This is an internal gap analysis. It is not a penetration test and it does not confer a certification.

The engagement dashboard is unchanged. It loads through service-role functions (`analytics_engagement_payload`, `analytics_growth_funnel`, `analytics_lifetime_totals`, `analytics_ask_mode_stats`, `analytics_conversion_funnel`, `analytics_activation_funnel`). Those functions do not read the views that were locked. After the change, each function still returns JSON.

Google Data Studio / Looker Studio is retired. The `looker_readonly` role could select `auth.users`, `v_users` (emails), `cpd_entries`, and `app_analytics`. Those grants have been removed. Do not reconnect Looker with that role.

## Already in place

- Email and password sign-in, email verification, session refresh, and an admin flag. Billing columns on `profiles` cannot be self-upgraded.
- Row-level security is enabled on every table in `public`. Chat, profiles, CPD, tools, PDP, and surveys are limited to the owning account. The policy list is in [rls-policies.md](./rls-policies.md).
- Account deletion and CPD export.
- Stripe webhook signature checks. Cron routes require a secret.
- Privacy policy, terms, and a [Trust Centre](../../src/app/trust/page.tsx) that only states what is true.
- Database region London. HTTPS on the public site. Mobile session material is held in the OS keychain.

## Closed in this pass

- `v_users` (id, created date, email) and the old admin/analytics views were selectable with the publishable API key. `anon` and `authenticated` no longer have that grant. `service_role` still does, which is what server code uses.
- Those views now run as the querying role (`security_invoker`), so a future grant cannot silently bypass row security.
- CPD insert, profile update, survey update, draft update, usage update, and content-report insert can no longer move a row onto another account.
- `rls_auto_enable()` is no longer callable from the public Data API.
- Flagged functions now have a fixed `search_path`.

## Still open

| Area | Position |
| --- | --- |
| Multi-factor authentication | Not in the product. Also turn it on for every human admin of Supabase, Vercel, GitHub, Google, Stripe, and the domain. |
| Leaked-password check | Off in Supabase Auth. Turn on Have I Been Pwned protection in the dashboard. |
| Rate limiting | In-memory, per server instance, on some routes. It does not hold under load. Tools and reflections use a monthly quota, not a rate limit. |
| DDoS | Vercel’s platform mitigation only. No application firewall rules in the repo. |
| Identifier redaction | Some AI steps strip emails, phones, and long numbers. Chat and tool text are stored as submitted. Referral marketing no longer says identifiers are removed or that nothing is retained. |
| AI retention | No zero-retention flag on OpenAI or Together calls. Account deletion does not reach those providers. |
| Backups | No tested restore and no written recovery point. Confirm Supabase daily backups and point-in-time recovery in the project plan, then record them in the register. |
| Monitoring | Product analytics and a Monday engagement email. No error tracker and no incident log. |
| Prompt injection | Fenced on the memory path. Ask and the document tools put user text in the same prompt as the clinical rules. |
| Full export and erasure | CPD export exists. There is no full-account export. Content reports are not deleted with the account. The privacy notice now says that. |
| Vulnerability scanning | Dependabot, CodeQL, Gitleaks, npm audit, and Trivy are now in GitHub Actions. They have not yet had a green run. |
| Penetration test | Not commissioned. Do not run OWASP ZAP against production without a written scope. |
| Wazuh | Not a fit. Umbil has no servers to host an agent on. |

## Standards

Buy Cyber Essentials (then Plus) before ISO 27001. ISO is a management system and an accredited audit; the register is the precursor, and a tool like Vanta does not certify you.

DSPT and DTAC matter when an NHS organisation is buying or when Umbil handles patient data. DCB0129 (clinical safety case, named clinical safety officer, hazard log) is required before digital triage is used on real patients. Terms today say Umbil is not a medical device. Triage can change that.

## Not claimed

ISO 27001, Cyber Essentials, Cyber Essentials Plus, DSPT, DTAC, and a DCB0129 safety case. The Trust Centre lists these as not held.
