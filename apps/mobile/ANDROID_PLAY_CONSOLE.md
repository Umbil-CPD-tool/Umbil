# Android / Google Play Console — release & test

Practical checklist for Umbil on Android. Package and EAS values come from `app.json` / `eas.json`. Do not invent Play Console IDs or service-account JSON in this repo.

## App identity

| Field | Value |
| --- | --- |
| App name | Umbil |
| Package name | `ai.umbil.app` |
| Marketing version | `1.0.0` (`expo.version` in `app.json`) |
| Android `versionCode` | Starts at `1`; **production** builds auto-increment via EAS (`appVersionSource: remote`) |
| Privacy policy | https://umbil.co.uk/privacy |
| Support / contact | In-app Contact screen; website https://umbil.co.uk |
| EAS project | `extra.eas.projectId` in `app.json` |
| Microphone | Required for Ask dictation (`RECORD_AUDIO`) |
| Push notifications | **None in v1** — do not declare FCM in Play forms yet |

## One-time setup

1. Google Play Console app for `ai.umbil.app` (organisation / identity docs as required by Google).
2. From `apps/mobile`:
   ```bash
   npm i -g eas-cli
   eas login
   eas init   # only if projectId is missing — do not invent a UUID
   ```
3. Set these on **EAS** for store builds (dashboard env, or `eas env:create` / secrets — never commit `.env`):
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` (anon / publishable only)
   - `EXPO_PUBLIC_API_URL=https://umbil.co.uk`
4. Create a Play Console service account / link Google credentials when EAS asks during the first `eas submit` (interactive — do not paste keys into git).
5. Optional deep links: Digital Asset Links for `https://umbil.co.uk` → `ai.umbil.app` if you rely on `/auth` App Links.

## Which build to use

| Goal | Command | Artefact | Where it goes |
| --- | --- | --- | --- |
| Quick install on your phone (dev client, Metro) | `eas build --profile development --platform android` | **APK** | Sideload; then `npm run start:dev-client` |
| Play **Internal testing** / closed testing | `eas build --profile production --platform android` | **AAB** | Upload or `eas submit` |
| Store production | same production AAB after testing | **AAB** | Promote the tested release |

Production Android is always an **app bundle** (`eas.json` → `buildType: app-bundle`). Internal testing on Play also needs an AAB, not the development APK.

```bash
cd apps/mobile

# Dev APK for device testing (dictation works; needs Metro)
eas build --profile development --platform android

# Store AAB (versionCode auto-increments)
eas build --profile production --platform android

# After the AAB finishes, submit to Play
eas submit --profile production --platform android
```

Build status and download links: https://expo.dev (project → Builds).

## Play Console tracks (recommended order)

1. **Internal testing** — add yourself / a few testers, install via the Play opt-in link.
2. **Closed testing** (optional) — wider clinical testers before public.
3. **Production** — promote the same release after smoke tests pass.

Do not create a new production release for every tiny fix; promote a build that already passed Internal testing when you can.

## Listing copy (fill in Console)

Use real screenshots from a phone build. Suggested stubs:

- **Short description** (≤80 chars): Clinical workflow assistant for UK doctors — Ask, tools, CPD.
- **Full description**: Paste a short version of the website pitch; stress **no patient-identifiable information** in Ask, and that clinicians must verify doses / guidance.
- **Category**: Medical (confirm against current Play categories).
- **Contact email**: your Umbil support address.
- **Privacy policy**: `https://umbil.co.uk/privacy` (required).
- **Screenshots**: phone required; 7" / 10" tablet optional. Portrait only.

## Data safety (Play form hints)

Answer in the Console from product reality — this is a guide, not legal advice.

| Topic | Likely answer for Umbil |
| --- | --- |
| Collects user data? | **Yes** — account email, name, role/grade, clinical notes the user types, CPD / portfolio content they save |
| Shared with third parties for advertising? | **No** advertising SDK |
| Encrypted in transit? | **Yes** (HTTPS) |
| Users can request deletion? | **Yes** — in-app account deletion (Settings) |
| Health-related? | Users may store **professional** learning / clinical workflow text; not a patient EHR. Describe accurately in the form |
| Location / contacts / photos? | Only if a future feature needs them — current mic permission is for dictation audio, not gallery scraping |
| Push / FCM | **Not collected** in v1 |

## Pre-release smoke test (Internal testing)

Install from the Play Internal testing link (or sideload the **development** APK for earlier checks).

- [ ] Sign up / sign in / OTP / forgot password
- [ ] Home: “Smarter medicine starts here.” + Ask bar layout
- [ ] Ask (typed) streams; follow-up composer stays **above** the keyboard (bottom of box not clipped)
- [ ] Mic dictation: words appear while speaking (needs native build, not Expo Go)
- [ ] Tools → Referral Writer; Refine + keyboard clearance
- [ ] Create account: role field + chips are **light** (not black) even if the phone is in dark mode
- [ ] Profile completion / weekly summary / streak popups dismiss cleanly
- [ ] Learning Log, Profile, PDP, Appraisals drawer destinations
- [ ] Settings → dark mode toggle; legal links; delete account still present
- [ ] Pro limit alert still routes to Pro / student email

## Common pitfalls

- **Expo Go** cannot prove store / dictation behaviour — use a development or production build.
- Uploading an **APK** to Play production will be rejected; use the production **AAB**.
- If submit fails on credentials, re-run `eas submit` and complete the Play service-account link; do not commit the JSON key.
- Env mismatch (API still pointing at localhost) only shows up in store builds if EAS secrets were not set — confirm on the EAS project before the first production build.
- After changing native plugins (`expo-audio`, etc.), rebuild; OTA alone will not pick up new native code.

## Related files

- [`eas.json`](./eas.json) — build / submit profiles  
- [`app.json`](./app.json) — package name, icons, mic permission  
- [`README.md`](./README.md) — day-to-day Expo / Metro  
- [`FEATURES.md`](./FEATURES.md) — remaining human store tasks  
