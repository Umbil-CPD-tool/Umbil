# Umbil compliance register

Owner: Mastering Medicine Ltd. Updated: 11 December 2026. Review: when a control changes, and before any certification or NHS submission.

Status key: **In place**, **Partial**, **Gap**.

This register is the evidence index. It is not a certificate. Supporting detail is in [gap-analysis.md](./gap-analysis.md) and [rls-policies.md](./rls-policies.md).

## Controls

| Control | Status | Evidence | Next action |
| --- | --- | --- | --- |
| Encryption in transit | In place | HTTPS on umbil.co.uk. Vercel terminates TLS. | Add HSTS once confirmed it will not break local or preview hosts. |
| Encryption at rest | Partial | Supabase disk encryption. London region. No column encryption. | Record the Supabase plan’s backup setting beside this row. |
| Authentication | Partial | Supabase email and password, email verification, password reset. | Turn on leaked-password protection in the Supabase Auth settings. |
| MFA | Gap | No factor enrolment in the app or the mobile client. | MFA on cloud admin accounts first, then admin users inside Umbil. |
| Access control | Partial | `is_admin` gate. Billing trigger. Row-level policies in [rls-policies.md](./rls-policies.md). | Keep new tables in a migration with RLS before they are exposed. |
| Public API exposure | In place | 11 Dec 2026: `v_users` and admin analytics views revoked from `anon` and `authenticated`. Looker grants revoked. | Re-check Supabase security advisors after each migration. |
| API authentication | Partial | Bearer token checked on account, billing, and tool routes. Guest Ask and dictation are intentional. | One shared auth helper so a new route cannot forget the check. |
| Rate limiting and DDoS | Partial | In-memory limiter on Ask, dictation, surveys, and reports. Vercel platform mitigation. | Durable limiter on Ask, dictation, and tools. |
| PII handling | Partial | Product rule is “do not enter identifiers”. Pattern redaction on some AI paths. Privacy notice matches that. | Redact before storage, or keep refusing patient identifiers and test the filters. |
| Account erasure | Partial | `DELETE /api/auth/delete-account` removes profile, chat, CPD, PDP, tools, memories, surveys. | Include content reports, or keep the notice’s exception and document the retention reason. |
| Data export | Partial | CPD CSV and appraisal outputs. | Full account export before relying on the right of access at volume. |
| AI subprocessors | Partial | OpenAI and Together are named in the privacy notice and Trust Centre. | Data processing terms and a retention setting (`store: false` where the API allows it). |
| Backups and recovery | Gap | No runbook in the repo. | Confirm backups in the Supabase dashboard. Write who restores, and the recovery point. Test once. |
| Vulnerability management | Partial | `.github/dependabot.yml` and `.github/workflows/security.yml` (Dependabot, npm audit, Gitleaks, Trivy, CodeQL). | Fix the first red run. Patch on a weekly cadence. |
| Logging and incident response | Gap | Product analytics and the Monday engagement email only. | One-page process: who decides, who to tell, ICO 72-hour clock. Security contact is support@umbil.co.uk. |
| Prompt injection | Partial | Memory writes reject instruction-override text. | Fence user text on Ask and the document tools. |
| Supplier list | In place | Trust Centre: Supabase, Vercel, OpenAI, Together, Stripe, Resend. | Add Tavily if web search is turned on for clinicians. |

## Standards crosswalk

| Standard | What it is | Position | When to spend |
| --- | --- | --- | --- |
| UK GDPR | Law that already applies | Partial. Controller is named. Notice, deletion, and region are documented. No record of processing or DPIA on file. | Now. Write the record of processing and a DPIA for clinical text sent to model providers. |
| Cyber Essentials, then Plus | UK baseline technical certification | Gap. Admin MFA, password breach checks, and a lived patching cycle are the likely failures. | First paid certification. Plus adds a hands-on test. |
| ISO 27001 | Information-security management system and an accredited audit | Gap. This register is the start of the evidence, not the ISMS. | Only if a contract requires it. |
| DSPT | NHS Data Security and Protection Toolkit | Gap. Not submitted. | When an NHS body asks, or before patient data is in scope. |
| DTAC | NHS procurement assessment (clinical safety, data protection, technical security, interoperability) | Gap. Not submitted. | When Umbil is in an NHS procurement. |
| DCB0129 / DCB0160 | Clinical safety for health IT | Gap. No safety case, hazard log, or named clinical safety officer. | Before digital triage is used on real patients. |

## Incident process (until a fuller runbook exists)

1. Whoever finds the issue emails support@umbil.co.uk and stops further exposure if they can do that safely.
2. A founder confirms what data was involved, which accounts, and whether it is still reachable.
3. If personal data was exposed to people who should not have it, record the time of discovery. UK GDPR expects a notification to the ICO within 72 hours where the risk requires it.
4. Fix, then write the date and the evidence link in this register.

## Dashboard tasks (not in git)

- Supabase Auth: enable leaked-password protection.
- Supabase: confirm daily backups and whether point-in-time recovery is on. Write the recovery point in the backup row above.
- MFA on Supabase, Vercel, GitHub, Google, Stripe, and the domain registrar for every admin.
- Name the person who owns privacy and incidents.
