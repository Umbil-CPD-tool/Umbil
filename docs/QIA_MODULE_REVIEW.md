# Umbil QIA Module: Process, Product, and Code Review Pack

**Purpose of this document:** Give another reviewer (human or AI) a complete, implementation-accurate picture of Umbil’s Quality Improvement Activity (QIA) module so they can suggest product, clinical, UX, security, and engineering improvements.

**Audience:** External AI reviewers and engineers who do **not** have the repository open.

**Snapshot date:** 30 December 2026  
**Branch context:** `jan27`  
**Product:** Umbil — UK clinical support platform (web + native app), about 1,000 users. Umbil is **not a medical device**. Clinicians remain responsible for appraisal evidence and for not entering patient identifiers.

**Current product stance:** QIA is **free**. Clinicians can start any template, use the AI coach, and export the appraisal PDF without Umbil Pro.

**Referral Writer caveat:** the featured Referral Writer QIA asks clinicians to use Umbil Referral Writer in Cycle 2. Referral Writer itself is still limited on the free plan (1 tool generation a month). The QIA UI now tells clinicians they can start the **7-day Umbil Pro trial** if they need enough Referral Writer runs for Cycle 2.

**AI coach model:** Together AI `zai-org/GLM-5.3-Flash`. Coach buttons show a loading state such as “Drafting your aim…”, “Checking your aim…”, “Summarising results…”, or “Preparing questions…”.

**How to use this pack**

1. Read sections 1–4 for the clinical/product process.
2. Read sections 5–10 for architecture, data, APIs, and platform differences.
3. Read section 11 for known implementation facts and gaps. These are observations, not a ranked backlog.
4. Use section 12 as the review brief: propose improvements with rationale, risk, and suggested change.

Do not invent features that are not described here. If you recommend a change, say whether it is product, clinical methodology, UX, security, or code.

---

## 1. What QIA is in Umbil

A QIA is a **two-cycle PDSA-style improvement project** that a UK clinician can run inside Umbil and export as appraisal evidence.

The intended clinical loop is:

1. Name a local problem.
2. Write a SMART aim and choose a measure.
3. Log Cycle 1 (baseline) cases with **no patient identifiers**.
4. Introduce one change.
5. Log Cycle 2 (re-measurement) using the same measure.
6. Compare the two cycles.
7. Reflect in the clinician’s own words.
8. Export an appraisal PDF, optionally save a Learning Log entry, and optionally share anonymised Umbil impact metrics.

QIA sits in the **Appraisals Hub**, alongside Teaching Feedback, PSQ, and MSF. It is **not** a standalone item in the global navigation.

| Surface | Where the clinician starts | Where the project is worked |
|---|---|---|
| Web | `/psq?tab=qia` (Appraisals Hub, QIA tab) | `/qia/[id]` |
| Legacy web URL | `/qia` redirects to `/psq?tab=qia` | same workspace |
| Mobile app | Appraisals / portfolio screen, QIA tab: `/(app)/(drawer)/portfolio?tab=qia` | `/(app)/qia/[id]` |

Global nav on web and the app drawer points to **Appraisals**, not QIA.

---

## 2. Clinical / appraisal intent

The module is designed around common UK appraisal expectations:

- A named local problem.
- A SMART aim with a measure, target, sample, and time frame.
- Baseline measurement, one intervention, re-measurement.
- Simple descriptive statistics (n, mean, median, min, max, absolute change, percentage change).
- Duration projects headline the **median**, matching the featured SMART aims. Mean is still shown.
- Compliance is stored as Yes/No (`1`/`0`) and displayed as Yes/n plus a percentage.
- Optional secondary 1–5 scores are summarised as a balancing measure and logged with 1–5 tap buttons.
- An explicit warning that samples under 10 per cycle are local observations, not proof of statistical significance.
- Structured reflection covering what the data showed, what worked and the challenges, and how the change will be sustained or followed by another PDSA cycle.
- Notes on team sharing and whether Cycle 2 confirmed good practice was already maintained.
- An exportable report the clinician can take to appraisal, including an AI-assistance declaration.

GMC-style language appears in Learning Log tags: `QIA`, `PDSA`, `Appraisal`, `Domain 2`.

The product also has a commercial evaluation goal: two templates are **Umbil-related** (`referral_writer`, `clinical_query`). If the clinician opts in, Umbil stores only anonymised aggregate metrics so it can evaluate real-world impact. Sharing is optional and is **not** required to export the PDF.

---

## 3. End-to-end clinician process

### 3.1 Start a project

From the Appraisals Hub QIA tab the clinician sees:

- A short “How a two-cycle QIA works” explainer.
- Existing projects with status and Continue / Delete.
- **New QIA**, which opens a create modal.

Templates:

| Key | Title | Featured | Umbil impact sharing | Default measure | Default n per cycle |
|---|---|---|---|---|---|
| `referral_writer` | Evaluating AI-Assisted Referral Writing Efficiency | Yes | Yes | Time per referral (minutes), plus optional 1–5 completeness and referral category | 10 |
| `clinical_query` | Clinical Query & Guideline Lookup Efficiency | No | Yes | Time to resolve query (minutes), plus optional 1–5 confidence and query category | 10 |
| `custom` | Custom QIA | No | No | Time per case (minutes) | 10 |

**Featured Referral Writer template (pre-filled):**

- Role: pre-filled from the clinician profile grade when present, otherwise GP
- Problem: referral letters take longer than they should, and the finished letter is not always complete enough to send without further editing.
- SMART aim: reduce median time to produce a complete referral letter by 20% within 4 weeks, using 10 consecutive baseline referrals and 10 consecutive referrals after introducing Umbil Referral Writer.
- Suggested change: introduce Umbil Referral Writer into routine referral workflow.

**Custom project:**

- Web: title, 1–2 sentence problem, optional AI draft (`draft_plan`) that fills SMART aim, measurable outcomes, and data-collection schema. Outcomes and schema are stored separately on `metric_config`, not concatenated into `smart_aim`.
- Mobile: editable custom title, problem, and aim. No AI draft on create.

On create, the project is inserted as `status = planning`, `current_step = 1`, then the clinician is sent to the 7-step workspace.

### 3.2 The seven workspace steps

Clinicians can jump to any step from the step chips. Progress is saved on the project (`current_step`). Each step has a short guide from `QIA_STEP_GUIDES`.

| Step | Name | What the clinician does |
|---|---|---|
| 1 | Aim | Edit title, role, problem, SMART aim, measurable outcomes, data-collection notes, metric type, target sample size. Featured templates pre-fill outcomes and collection notes. Metric type locks after the first logged case. Optional AI: **Refine Aim & Measures**, with a loading label while it runs. |
| 2 | Baseline | Log cases. Duration metrics show a stopwatch. Secondary 1–5 scores use tap buttons. Category placeholders and quick chips are template-specific: referral types for Referral Writer, query types for Clinical Query. Case input shows the unit, for example `(minutes)`. Progress bar vs target n. Zero-PII warning. Continue is an outline button so Log case stays the primary action. |
| 3 | Change | Record the change, date implemented, people/resources, early barriers. **Use suggested change** fills the template suggestion. Referral Writer projects can open Referral Writer and mention a 7-day Pro trial if eligible, or Pro/Student. Clinical Query projects can open Umbil Ask. |
| 4 | Re-measure | Log the same measure again. After the first Cycle 2 case, show running headline values for Cycle 2 and Cycle 1. Referral Writer projects can open Referral Writer, and Clinical Query projects can open Umbil Ask, while timing Cycle 2. |
| 5 | Results | Comparison table, headline change, secondary-score summary, bar chart, sample-size note. AI data summary is disabled until both cycles have at least one case. |
| 6 | Reflect | Results recap strip, three appraisal prompts, optional team-sharing and good-practice notes. AI reflection questions are disabled until both cycles have a case. Polish is muted until the clinician has typed text. |
| 7 | Export | Split into Appraisal Report and Portfolio & Status. Print/PDF, Learning Log with 30/60/90 minutes, optional PDP follow-up, mark completed on web. Learning Log and PDP buttons show a saved state after first use. Umbil templates: optional anonymised impact consent after at least 3 cases in each cycle, with live unlock progress. |

**Step 6 reflection prompts (exact product wording):**

1. What did the data show, and did you meet your aim?
2. What worked well and what challenges/limitations occurred?
3. How will you sustain this improvement or plan a further PDSA cycle?

**Zero-PII instruction shown while logging cases:**

> Do not enter any patient-identifiable data (no names, dates of birth, or NHS/CHI numbers).

This is a warning plus a soft client-side check. If a note or category looks like an email, NHS/CHI-style number, or date, the UI asks the clinician to confirm before saving. Notes are still stored as entered if the clinician proceeds.

### 3.3 Case logging

Each case row stores:

- `cycle`: `baseline` or `post`
- `case_number`: unique per project + cycle
- `value_numeric`: primary measure
- optional `secondary_value` (templates use a 1–5 score)
- optional `category_label`
- optional `note` (max 500 chars)

Metric types:

| Type | UI label | Stored primary value | Comparison unit shown |
|---|---|---|---|
| `duration` | Duration (minutes) | minutes, stopwatch available | minutes |
| `compliance` | Yes/No Compliance (%) | `1` = Yes, `0` = No | `%` |
| `score` | Numeric Score (1-5) | 1–5 | score |
| `count` | Count | number | count |

Stopwatch: start / pause / stop / reset. “Use this time” converts seconds to minutes rounded to 2 decimal places.

Target sample size is a **progress indicator**, not a hard gate. Clinicians can continue with fewer or more cases than the target.

Web and mobile both support edit and delete of a logged case. Mobile uses the shared `validateQiaEntryInput` helper for score and compliance rules.

### 3.4 Results maths

Shared pure functions in `packages/shared/src/qia/stats.ts`:

- `mean`, `median`, `min`, `max`, `n` per cycle
- headline value: **median** for duration, **mean** otherwise
- absolute change and percentage change use the headline value
- if the baseline headline is 0, percentage change is `null`
- `improved` uses `metric.lowerIsBetter` (duration defaults to lower-is-better; other types default to higher-is-better)
- sample note: if either cycle has n < 10, treat as a local observation, not a statistically significant result
- compliance display converts the 0/1 mean to a percentage and shows Yes/n
- secondary 1–5 scores are averaged per cycle when present

Important methodology facts:

- Featured SMART aims talk about median time; duration results now headline median and still show mean.
- Categories are stored on case rows and are not used in the cycle comparison.
- Anonymised impact stores baseline/post **means** and **medians**, the headline metric, and optional secondary score means. For duration projects, `pct_change` follows the median headline. Clinical Query SMART aims now ask for a **mean** self-rated confidence so the balancing score matches the computed secondary mean.

AI data-summary prompt and the in-app sample note both use **n < 10**.

### 3.5 Status derivation

Status is derived, not freely chosen by the clinician, except “Mark completed” on web step 7.

Order of checks in `deriveQiaStatus`:

1. If all three reflection fields are filled **and** there is at least one Cycle 2 case → `completed`. “Mark completed” also requires those conditions.
2. Else if any Cycle 2 case exists → `remeasurement`
3. Else if intervention has change / date / people text → `intervention`
4. Else if any Cycle 1 case exists → `baseline`
5. Else → `planning`

Completed status is no longer sticky. If the clinician later clears reflections, status is derived again from the current data.

### 3.6 Export and Learning Log

**Web export (free):**

- Print: writes the HTML report into a hidden frame, then opens the browser print dialog
- Download PDF: `@react-pdf/renderer` via `QiaReportPdf`
- Save to Learning Log: creates a CPD entry with clinician-chosen 30 / 60 / 90 minutes, tags above, aim as the answer, and the three reflections joined. The button stays disabled until at least one Cycle 2 case or reflection field has content.
- Add PDP follow-up goal
- Mark completed

**Mobile export (free):**

- Builds the same HTML report, `expo-print` `printToFileAsync`, then `expo-sharing`
- Save to Learning Log with 30 / 60 / 90 minutes
- No separate Print button; share sheet is the export path
- No “Mark completed” button on the current mobile export step (status can still become completed via filled reflections + Cycle 2 cases)

Report contents:

- Clinician name, role, date range
- Title, “Two-Cycle QIA / PDSA”, template title
- Problem, SMART aim
- Measure and intervention fields
- Cycle comparison table and headline bar chart
- Secondary score summary when present
- Anonymised case log (cycle, case number, value, secondary score, category when any case has one, note)
- Three reflection answers, team sharing, and good-practice / follow-up notes
- Footer: `Self-logged QI data (no patient-identifiable information). Optional AI coaching/wording assistance used: Yes/No. The clinician authored all reflections and takes responsibility for the veracity of this submission.`

Filename pattern: `Umbil_QIA_Report_<slug>.pdf`

The web PDF paginates across A4 pages, with a repeating header and page numbers.

### 3.7 Optional anonymised impact sharing

Available only for `referral_writer` and `clinical_query`, and only after at least 3 cases in each cycle.

If the clinician opts in, Umbil stores:

- template key
- role label (dropped if it looks like PII)
- baseline n, post n
- baseline mean, post mean
- baseline median, post median
- headline metric (`median` for duration, `mean` otherwise)
- percentage change for that headline metric
- optional secondary/balancing score means
- metric unit
- consent version (`2026-12-30`)
- `source_hash` = HMAC-SHA256 of `userId:projectId` using `QIA_CONSENT_PEPPER` if set, otherwise `SUPABASE_SERVICE_KEY`. Hashing fails closed if neither secret is configured.

It does **not** store user id, email, name, notes, reflections, problem text, or SMART aim in `qia_anonymised_impact`.

Revoking consent deletes the anonymised row and clears consent fields on the project.

If the clinician has already opted in, logging, editing, or deleting a case silently re-syncs the anonymised row while both cycles still have at least 3 cases. If a deletion drops either cycle below 3, sharing is revoked automatically.

Deleting a project calls `POST /api/qia/delete`, which removes the anonymised impact row, entries, and project.

Account deletion recomputes the hashes for that user’s projects and deletes matching anonymised rows.

There is currently **no admin UI** that reads `qia_anonymised_impact`. RLS allows admins to SELECT; writes go through the service-role consent API.

---

## 4. Access, plans, and gating

Constants in `packages/shared/src/qia/gating.ts`:

| Flag | Current value | Meaning |
|---|---|---|
| `QIA_REPORT_REQUIRES_PRO` | `false` | PDF / print / mobile share are free |
| `QIA_AI_REQUIRES_PRO` | `false` | All coach modes are free |
| `QIA_FREE_TIER_ALL_TEMPLATES` | `true` | Free users may start every QIA template |
| `QIA_IMPACT_MIN_CYCLE_N` | `3` | Minimum cases per cycle before impact sharing |
| `QIA_SMALL_SAMPLE_N` | `10` | Shared small-sample warning threshold |

Coach API:

- Requires a Bearer token
- Rate-limited per user: 15 requests / hour on Free, 40 requests / hour on Pro
- Does **not** require Pro
- Redacts identifiers from problem, aim, user text, title, and role label
- If `TOGETHER_API_KEY` is missing, or the model fails / returns unparsable JSON, it returns deterministic fallbacks with `fallback: true`

There is no QIA-specific monthly usage counter.

---

## 5. Architecture overview

```
Clinician (web or app)
        |
        |  Appraisals Hub  -->  QIA dashboard / create modal
        |  /qia/[id] workspace (7 steps)
        |
        +--> Supabase (anon/authenticated client + RLS)
        |      qia_projects
        |      qia_entries
        |
        +--> POST /api/qia/coach     (free AI, Together GLM-5.3-Flash)
        +--> POST /api/qia/consent   (service role write to qia_anonymised_impact)
        +--> POST /api/qia/delete    (revoke impact hash, then delete project)
        |
        +--> PDF / print / expo-print from shared report builder
        +--> Learning Log (cpd_entries)
```

Design choice: **shared domain logic**, **platform-specific UI**.

- Pure types, templates, stats, status, timer, consent payload, AI fallbacks, report HTML, and step guides live in `packages/shared/src/qia/` and are exported from `@umbil/shared`.
- Web re-exports many of those modules through `src/lib/qia/*` so existing imports keep working.
- Web UI: React client components.
- Mobile UI: Expo Router screens talking to the same tables and the same Next.js APIs.

CRUD for projects and entries is done **directly against Supabase from the client**, protected by RLS. AI and consent go through authenticated Next.js routes because they need the model key or the service role.

---

## 6. File map

### Shared domain (`packages/shared/src/qia/`)

| File | Role |
|---|---|
| `types.ts` | Statuses, templates, metric types, project/entry/report field shapes |
| `templates.ts` | Three templates and helpers |
| `guides.ts` | Step 1–7 titles and body copy |
| `gating.ts` | Free-access flags, consent version, sample thresholds |
| `identifiers.ts` | Soft PII warning helpers |
| `entryValidation.ts` | Shared case-entry validation used by mobile |
| `stats.ts` | Descriptive stats and cycle comparison |
| `status.ts` | Derive project status from entries / intervention / reflection |
| `timer.ts` | Stopwatch formatting and seconds → minutes |
| `normalize.ts` | Map raw DB rows into typed objects |
| `consent.ts` | Build anonymised payload; PII heuristics |
| `aiFallback.ts` | Offline / failure fallbacks for each coach mode |
| `report.ts` | Build report object + HTML for print / mobile PDF |
| `escapeHtml.ts` | HTML escaping for print output |
| `index.ts` | Barrel export |

### Web

| File | Role |
|---|---|
| `src/app/psq/page.tsx` | Appraisals Hub; QIA tab embeds `QiaDashboard` |
| `src/app/qia/page.tsx` | Redirect to `/psq?tab=qia` |
| `src/app/qia/[id]/page.tsx` | Workspace route |
| `src/components/qia/QiaDashboard.tsx` | List, delete, create modal, AI draft |
| `src/components/qia/QiaWorkspace.tsx` | 7-step workspace |
| `src/components/qia/QiaEntryLogger.tsx` | Case log UI |
| `src/components/qia/QiaStopwatch.tsx` | Duration timer |
| `src/components/qia/QiaComparisonChart.tsx` | Headline comparison bars |
| `src/components/qia/QiaReportPdf.tsx` | `@react-pdf/renderer` document |
| `src/components/qia/downloadQiaReport.tsx` | Client PDF download |
| `src/lib/qia/validation.ts` | Zod schemas (create, update, entry, coach, consent) |
| `src/lib/qia/client.ts` | Bearer headers from the Supabase session |
| `src/lib/qia/consentHash.ts` | HMAC source hash |
| `src/app/api/qia/coach/route.ts` | AI coach |
| `src/app/api/qia/consent/route.ts` | Consent share / revoke |
| `src/app/api/qia/delete/route.ts` | Delete project and anonymised impact |
| `src/middleware.ts` | `/qia` is a protected route |
| `src/app/robots.ts` | Disallow `/qia/` |
| `src/app/privacy/page.tsx` | Mentions QIA storage and optional anonymised sharing |
| `src/app/api/auth/delete-account/route.ts` | Deletes QIA rows and anonymised impact hashes |

Web wrappers that re-export shared code: `src/lib/qia/types.ts`, `stats.ts`, `status.ts`, `timer.ts`, `templates.ts`, `normalize.ts`, `gating.ts`, `consent.ts`, `aiFallback.ts`, `report.ts`.

### Mobile

| File | Role |
|---|---|
| `apps/mobile/app/(app)/(drawer)/portfolio.tsx` | Appraisals hub including QIA tab and create modal |
| `apps/mobile/app/(app)/qia/[id].tsx` | Native 7-step workspace |
| `apps/mobile/src/lib/store/qia.ts` | Supabase CRUD helpers |
| `apps/mobile/src/lib/qiaApi.ts` | Calls web `/api/qia/coach`, `/api/qia/consent`, and `/api/qia/delete` |
| `apps/mobile/app/(app)/_layout.tsx` | Registers `qia/[id]` stack screen |

### Database and tests

| File | Role |
|---|---|
| `supabase/migrations/20261225132101_qia_module.sql` | Tables, constraints, indexes, RLS, grants |
| `supabase/migrations/20261230012000_qia_impact_headline_metrics.sql` | Adds median, headline metric, and secondary score columns to anonymised impact |
| `src/lib/qia/stats.test.ts` | Stats |
| `src/lib/qia/validation.test.ts` | Zod |
| `src/lib/qia/consent.test.ts` | Anonymised payload / PII checks |
| `src/lib/qia/lifecycle.test.ts` | Template → stats → consent → fallback → report |
| `src/lib/qia/reportPdf.test.tsx` | PDF / HTML report rendering |

Run: `npx tsx --test "src/lib/qia/*.test.ts" "src/lib/qia/*.test.tsx"` or `npm test`.

---

## 7. Data model

Migration: `supabase/migrations/20261225132101_qia_module.sql`. Applied to the live Supabase project. Idempotent (`if not exists` / drop-and-recreate policies).

### `public.qia_projects`

Owned by `user_id` → `auth.users` ON DELETE CASCADE.

Important columns:

- `title` (1–160 chars)
- `template_key`: `referral_writer` \| `clinical_query` \| `custom`
- `status`: `planning` \| `baseline` \| `intervention` \| `remeasurement` \| `completed`
- `role_label`, `problem`, `smart_aim`
- `metric_config` jsonb, including optional `measurableOutcomes`, `dataCollectionSchema`, `aiAssisted`, `teamSharing`, and `practiceMaintained`
- `target_sample_size` 1–200, default 10
- `intervention_details` jsonb: `changeIntroduced`, `implementedOn`, `peopleAndResources`, `earlyBarriers`
- `reflection` jsonb: `dataShowed`, `workedAndChallenges`, `sustainAndNext`
- `consent_shared`, `consent_at`, `consent_version`
- `current_step` 1–7
- `created_at`, `updated_at`

### `public.qia_entries`

- `project_id` → `qia_projects` ON DELETE CASCADE
- `user_id` → `auth.users` ON DELETE CASCADE
- unique `(project_id, cycle, case_number)`
- `value_numeric >= 0`
- note ≤ 500 chars

Insert/update RLS requires the entry `user_id` to match `auth.uid()` **and** the parent project to belong to that user.

### `public.qia_anonymised_impact`

No `user_id`. Unique `source_hash`. Template check allows only the two Umbil templates. Authenticated users have SELECT grant, but the only SELECT policy is admin (`profiles.is_admin is true`). Ordinary clinicians cannot read this table. Writes are service-role only.

### RLS summary

- Projects and entries: clinician can SELECT/INSERT/UPDATE/DELETE own rows (`TO authenticated`, `auth.uid() = user_id`).
- Anonymised impact: admin SELECT only.
- Explicit `GRANT`s exist because new Supabase tables are not automatically exposed to PostgREST.

---

## 8. API contracts

The QIA API routes support CORS preflight and expect `Authorization: Bearer <supabase access token>`. Payload size cap: 20,000 bytes.

### `POST /api/qia/coach`

Auth required. Pro is not required. Rate-limited.

Request (`coachRequestSchema`):

```json
{
  "mode": "draft_plan | refine_aim | data_summary | reflection_questions | polish_wording",
  "projectId": "uuid optional",
  "problem": "optional",
  "title": "optional",
  "smartAim": "optional",
  "roleLabel": "optional",
  "metricType": "duration | compliance | score | count",
  "userText": "optional",
  "comparison": {
    "baselineN": 0,
    "postN": 0,
    "baselineMean": null,
    "postMean": null,
    "percentChange": null,
    "unit": "minutes"
  }
}
```

If `projectId` is present, the server loads that project and its entries with the service role **after** checking `user_id`, then recomputes comparison from stored data. Client-supplied comparison is used only when `projectId` is absent.

Problem / aim / user text are passed through `redactClinicalIdentifiers` before the model call.

Model: Together AI `zai-org/GLM-5.3-Flash`, temperature `0.2`, max output tokens `900`. The route asks for JSON only, extracts the first `{...}` block, and validates it with a Zod object schema before using the fields.

| Mode | Model is asked to return | Used on |
|---|---|---|
| `draft_plan` | `{ smartAim, measurableOutcomes, dataCollectionSchema }` | Web create modal, custom template |
| `refine_aim` | `{ critique }` | Step 1 |
| `data_summary` | `{ summary }` | Step 5 |
| `reflection_questions` | `{ questions: string[] }` (3–4) | Step 6 |
| `polish_wording` | `{ polished }` | Step 6; must not add new claims |

Coach system rules of note:

- Do not invent patient identifiers.
- Critique aims; do not lock the clinician into the rewrite.
- Data summary must not overclaim.
- Reflection coach asks questions and must not write the reflection.
- Polish only tightens existing wording.

### `POST /api/qia/consent`

```json
{ "projectId": "uuid", "share": true }
```

- `share: false`: delete anonymised row by hash; clear project consent fields.
- `share: true`: rebuild payload from current project + entries; reject custom templates; require at least 3 cases in each cycle; run `anonymisedPayloadContainsPii`; upsert by `source_hash`; set consent fields.
- Response on share includes the anonymised `payload` so the client can confirm what was stored.

### `POST /api/qia/delete`

```json
{ "projectId": "uuid" }
```

Verifies ownership, deletes the anonymised impact row by HMAC hash, then deletes entries and the project.

---

## 9. Web vs mobile parity

| Capability | Web | Mobile |
|---|---|---|
| Hub entry | Appraisals `/psq?tab=qia` | Portfolio QIA tab |
| Create from templates | Yes | Yes |
| Custom AI draft on create | Yes | No |
| Custom project title | Editable | Editable |
| 7-step workspace | Yes | Yes |
| Stopwatch | Yes | Yes |
| Edit logged case | Yes | Yes |
| Delete logged case | Yes | Yes |
| Client Zod on create/log | Yes | Shared `validateQiaEntryInput` for case values |
| Score / compliance input enforcement | Yes in logger + schema | Yes, including Yes/No compliance buttons |
| AI coach modes | All five | Refine, summary, questions, polish. No create-time draft |
| PDF | Print + `@react-pdf` download | HTML → expo-print → share |
| Learning Log | Yes, 30/60/90 minutes | Yes, 30/60/90 minutes |
| Mark completed | Yes | No dedicated button |
| Impact consent | Checkbox + revoke | Toggle button |
| Delete project | Yes, via `/api/qia/delete` | Yes, via `/api/qia/delete` |
| Delete project also removes anonymised impact | Yes | Yes |

Account deletion also removes anonymised impact.

---

## 10. Security, privacy, and safety controls

Intended controls:

- Auth middleware on `/qia` and `/qia/[id]`.
- RLS ownership on projects and entries.
- Consent writes isolated to a service-role API.
- Anonymised table has no clinician identity column.
- HMAC hash allows revoke and account deletion without storing `user_id` on the impact table.
- Coach redacts identifiers in free text before the model.
- HTML report escapes interpolated values.
- Privacy Policy describes QIA storage and optional anonymised sharing.
- UI warns against patient identifiers.

Current limits of those controls:

- Case notes, problem text, and reflections are stored as entered. The UI warns and asks for confirmation if a note looks identifiable.
- Consent payload builder drops role labels matching a simple PII regex. The consent API also calls `anonymisedPayloadContainsPii` before upsert.
- HMAC hashing fails closed if neither `QIA_CONSENT_PEPPER` nor `SUPABASE_SERVICE_KEY` is set. Existing hashes remain valid when the service key is used as the pepper.
- Coach is rate-limited. Consent and delete rely on auth plus ownership checks.
- Coach JSON is extracted heuristically, then checked with Zod.
- Direct client writes mean a modified client can skip some UI validation; DB constraints still apply.

---

## 11. Known implementation facts a reviewer should not miss

These are current behaviours, useful when proposing improvements:

1. **Navigation:** QIA is inside Appraisals. `/qia` is only a redirect. Workspaces still live at `/qia/[id]`.
2. **QIA is free:** templates, AI coach, and PDF export do not require Pro. Referral Writer itself is still capped on the free plan; the UI points clinicians to the 7-day Pro trial.
3. **Two-cycle only:** there is no third PDSA cycle or run chart over time. Secondary 1–5 scores are now summarised as a balancing measure.
4. **Duration headline is median.** Mean is still shown. Anonymised impact stores means, medians, headline metric, and secondary score means, and `pct_change` follows the headline metric.
5. **Compliance display:** stored 0/1, shown as Yes/n and percentage.
6. **Sample-size threshold is n < 10** in both the UI and the AI summary.
7. **Steps are not locked.** A clinician can open Export before logging cases.
8. **Target n is advisory.**
9. **Metric type locks after the first logged case.**
10. **Web and mobile are closer, but not identical.** Mobile still has no create-time AI draft and no Mark completed button.
11. **Project delete revokes anonymised impact** through `/api/qia/delete`.
12. **No product surface yet consumes the anonymised impact table.**
13. **Web PDF paginates.** Mobile export still uses the HTML report.
14. **Learning Log duration is selectable:** 30 / 60 / 90 minutes.
15. **`docs/UMBIL_COMPLETE_PLATFORM_GUIDE.md` (25 Dec 2026) does not yet describe QIA.** Privacy Policy does.
16. **Custom outcomes and data-collection notes** are stored on `metric_config`.
17. **Status can become `completed` from reflections plus Cycle 2 cases**, without export. Completed is no longer sticky if reflections are later cleared.
18. **Referral Writer intervention step deep-links to the Referral Writer tool** (`/dashboard?tool=referral` on web; tools modal on mobile).
19. Tests cover shared logic, validation, consent payload, lifecycle, and PDF rendering. They do not fully cover UI, RLS, or live API routes.

---

## 12. Review brief for other AIs

Please review this QIA module as a production clinical appraisal feature. Return concrete recommendations, not generic advice.

Please cover:

1. **Clinical methodology:** Is this a credible two-cycle QIA/PDSA for UK appraisal? What is missing or misleading (median vs mean, compliance %, small samples, secondary measures, consecutive cases, sustainability)?
2. **First-time UX:** Can a GP who has never done a QIA complete the featured Referral Writer project without getting lost? Where would they stall?
3. **Appraisal output:** Would a typical appraiser accept the PDF as QIA evidence? What should be added, removed, or worded more carefully?
4. **AI coach:** Are the five modes the right split? Where could the model overclaim, write the reflection, or leak identifiers?
5. **Privacy / UK GDPR:** Are the anonymised impact design, consent copy, revoke path, and account deletion sufficient? What residual risk remains?
6. **Security / RLS:** Any ownership, grant, or service-role concerns?
7. **Web/mobile parity:** Which gaps matter for real clinicians, and which can wait?
8. **Data model / stats:** What schema or calculation changes would make the results more honest and useful?
9. **Engineering quality:** Duplication, validation gaps, PDF overflow, status derivation, delete/consent consistency.
10. **Prioritised improvements:** Give a short list of high / medium / low changes, each with why it matters and what to change.

Constraints to respect unless you argue they should change:

- Keep QIA inside the Appraisals Hub.
- Do not require patient-identifiable data.
- Keep QIA free: templates, AI coach, and appraisal PDF.
- Keep anonymised impact sharing optional and free of PII.
- Prefer shared `@umbil/shared` logic over duplicating web and mobile rules.

Please do **not** propose turning Umbil into an EHR, adding patient identifiers, or claiming statistical significance from these small local samples.
