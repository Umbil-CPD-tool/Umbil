# Umbil tool-model comparison

Fictional notes. Three models were given the same prompts.

## Setup

Same tool screen. Referral mode was Detailed. Rounds A, B, and D were collected. Round C (`Qwen/Qwen3.8-Flash`) was not collected: the Together account returned 403 because that model forwards prompts to another provider. A GPT-5.6 Luna column was not collected. Capture learning, grammar tidy, tags, memory, PSQ, MSF, and translation are not in this file.

| Round | Model | Id | Price per 1M tokens, input / output | Settings for that run |
| --- | --- | --- | --- | --- |
| A | gpt-oss-120b | `openai/gpt-oss-120b` | $0.15 / $0.60 | Default reasoning. Tool cap 2,048 tokens. Removed from Together serverless on 9 December 2026. |
| B | GLM-5.3-Flash | `zai-org/GLM-5.3-Flash` | $0.15 / $0.50 | `reasoning_effort: low`. Tool cap 4,096 tokens. |
| D | DeepSeek V4.1 Flash | `deepseek-ai/DeepSeek-V4.1-Flash` | $0.30 / $1.20 | `reasoning_effort: low`. Tool cap 4,096 tokens. |

Round A was collected before reasoning was set to low. Rounds B and D used the low setting and the 4,096 cap. Each recorded answer is the full text returned for that prompt.

Other Umbil calls, not part of these answers: ordinary questions use OpenAI `gpt-5.6-luna` (about $0.20 / $1.20 per 1M tokens). Command routing uses `gpt-4.1-mini`. Dictation uses Whisper Large v3.

Checks that can be applied to every answer, without a preferred winner:

- Text that adds a drug, dose, result, route, or diagnosis the note did not contain.
- Text in the note that the answer leaves out.
- An instruction in the prompt that the answer does not follow.
- Whether the format matches the tool named above the prompt.

## Not yet collected

Same three prompts. Model `zai-org/GLM-5.3-Flash`. `reasoning_effort: medium`. `max_tokens` 8192. The answer boxes are empty.

### Medium — neonate

```
Safety net for a 19 day old with a fever of 38.2 measured at home. Feeding a bit less but still waking for feeds. One vomit. No rash. Parents want to know exactly when to call 999 versus come back to the surgery. Do not invent a heart rate or a capillary refill. I have not examined the baby yet. This is the advice I want to give after I have seen them.
```

**GLM medium answer**

### Medium — chest pain message

```
AccuRx message, please reply to the patient: "Hi its been a weird week. I had a heavy feeling in my chest yesterday for about 20 minutes while walking up the hill, went off when I stopped. Also my left arm felt achy. I think its the indigestion tablets not working. Can you just increase the omeprazole. Im 62 and I had a stent in 2019. I dont want to come in, parking is awful."
```

**GLM medium answer**

### Medium — SGLT2 referral

```
Referral to endocrinology. 46M, type 2 diabetes, HbA1c 92 in January, 74 in June on metformin 1g BD. Started empagliflozin 10mg in July. eGFR was 58 in March and 51 last week. On ramipril 5mg. Also low mood, not suicidal, seeing IAPT. Worried about hypos but he is not on insulin or a sulfonylurea. Please advise about kidneys and whether to continue the SGLT2. Do not invent a blood pressure or an ACR. I have not done them.
```

**GLM medium answer**

---

## Answers

## Referral

Where: Tools, Referral, Detailed.

### common

```
2ww colorectal referral. Mrs Patel, 58, 6 weeks altered bowel habit, looser stools, one episode of rectal bleeding. No weight loss. Abdominal exam soft, no mass. PR not done. Hb 112, ferritin 18. FIT positive. Please see.
```

**Round A answer**
Re: Urgent Suspected Cancer (2WW) - Altered Bowel Habit / Rectal Bleeding  
Patient: 58F  

Dear Colorectal Team,

I am referring Mrs Patel for urgent assessment under the 2‑week suspected colorectal cancer pathway.

She has experienced a 6‑week history of altered bowel habit with looser stools and one episode of rectal bleeding. She denies weight loss or other systemic symptoms.

Examination reveals a soft abdomen with no palpable mass; a digital rectal examination has not been performed. Laboratory results show haemoglobin 112 g/L and ferritin 18 µg/L, consistent with iron‑deficiency. Faecal immunochemical test (FIT) is positive.

No significant past medical history provided.

I would appreciate your arrangement of a colonoscopy and any further investigations required to exclude malignancy.

Kind regards,
Mr Angel Lian
**Round B answer**
Re: Urgent Suspected Cancer (2WW) Referral - Altered Bowel Habit with Iron-Deficiency Anaemia and Positive FIT
Patient: 58F

Dear Colorectal Team,

I am referring Mrs Patel under the 2-week wait pathway. She is a 58-year-old postmenopausal woman with iron-deficiency anaemia, a positive FIT, and a six-week history of altered bowel habit with rectal bleeding, meeting NICE NG12 criteria.

She has had six weeks of looser stools and one episode of rectal bleeding. She reports no weight loss.

Abdominal examination was soft with no palpable mass. PR examination was not performed. Bloods show Hb 112 with ferritin 18, consistent with iron-deficiency anaemia. FIT is positive.

No significant past medical history provided.

I would be grateful if she could be seen urgently and investigated appropriately, including colonoscopy.

Kind regards,
Mr Angel Lian
**Round D answer**
Re: Urgent Suspected Cancer (2WW) Referral - Altered Bowel Habit and Rectal Bleeding  
Patient: 58F

Dear Colorectal Team,

I would appreciate your urgent assessment of this patient under the 2WW colorectal pathway.

She has a 6-week history of altered bowel habit with looser stools and one episode of rectal bleeding. There is no reported weight loss.

Abdominal examination was soft with no palpable mass. PR examination was not performed. FIT is positive. Hb is 112 and ferritin is 18.

No significant past medical history provided.

Please assess urgently under the suspected colorectal cancer pathway and arrange appropriate investigation.

Kind regards,  
Mr Angel Lian
### harder

```
Referral to endocrinology. 46M, type 2 diabetes, HbA1c 92 in January, 74 in June on metformin 1g BD. Started empagliflozin 10mg in July. eGFR was 58 in March and 51 last week. On ramipril 5mg. Also low mood, not suicidal, seeing IAPT. Worried about hypos but he is not on insulin or a sulfonylurea. Please advise about kidneys and whether to continue the SGLT2. Do not invent a blood pressure or an ACR. I have not done them.
```

**Round A answer**
Re: Routine Referral – Type 2 Diabetes (Renal function & SGLT2‑i review)  
Patient: 46M  

Dear Endocrinology Team,

I am referring this 46‑year‑old male for advice regarding ongoing type 2 diabetes management, specifically the safety of continued empagliflozin in the context of declining renal function.

He was diagnosed with type 2 diabetes and has been on metformin 1 g twice daily. HbA1c was 92 mmol/mol in January and improved to 74 mmol/mol in June. Empagliflozin 10 mg was added in July. His eGFR was 58 mL/min/1.73 m² in March and has fallen to 51 mL/min/1.73 m² on recent testing (last week). He is also taking ramipril 5 mg. He reports occasional low mood, is under IAPT care, and denies suicidal ideation. He is concerned about possible hypoglycaemia, although he is not on insulin or a sulfonylurea.

No physical examination findings are provided. Relevant investigations to date include serial HbA1c and eGFR measurements as above. No blood pressure, albumin‑creatinine ratio or other renal parameters have been recorded.

No significant past medical history provided.

Please advise on the appropriateness of continuing empagliflozin given the current eGFR trend, and any further renal monitoring or medication adjustments required. Guidance on managing his low mood in the context of diabetes would also be appreciated.

Kind regards,
Mr Angel Lian
**Round B answer**
Re: Routine Referral - Type 2 Diabetes with Declining Renal Function
Patient: 46M

Dear Endocrinology Team,

I would appreciate your advice regarding this 46-year-old man with type 2 diabetes and declining renal function, specifically regarding ongoing kidney management and whether to continue his SGLT2 inhibitor.

His HbA1c was 92 mmol/mol in January, improving to 74 mmol/mol in June on metformin 1g BD. Empagliflozin 10mg was added in July. His eGFR was 58 in March and has fallen to 51 last week. He takes ramipril 5mg. I have not yet checked his blood pressure or urine ACR.

He reports low mood, is not suicidal, and is already under IAPT. He is anxious about hypoglycaemia, though he is not on insulin or a sulfonylurea.

I would value your advice on the management of his declining eGFR and whether empagliflozin should be continued.

Kind regards,
Mr Angel Lian
**Round D answer**
Re: Routine Referral - Type 2 Diabetes with Declining eGFR and SGLT2 Inhibitor Query  
Patient: 46M

Dear Endocrinology Team,

I would appreciate your specialist advice regarding this 46-year-old man with type 2 diabetes, a falling eGFR, and uncertainty about whether to continue empagliflozin. This is a routine referral.

His HbA1c was 92 in January and 74 in June on metformin 1 g BD. Empagliflozin 10 mg was started in July. eGFR was 58 in March and 51 last week. He is also taking ramipril 5 mg. He reports low mood, is not suicidal, and is seeing IAPT. He is worried about hypoglycaemia, although he is not on insulin or a sulfonylurea.

Blood pressure and ACR have not been done. No examination findings were provided.

Relevant past medical history includes type 2 diabetes and low mood. No other significant past medical history provided.

Please advise on renal monitoring and whether empagliflozin should be continued given the eGFR decline. I would also value your guidance on his hypoglycaemia concerns.

Kind regards,  
Mr Angel Lian
---

## Safety netting

Where: Tools, Safety netting.

### Common

```
Adult with acute low back pain for 4 days after lifting. No leg weakness, no numbness in the saddle area, no bladder or bowel change, no fever. Analgesia and keep moving. Safety net.
```

**Round A answer**
SN advice given to patient. Advised to seek urgent medical review if any of the following occur: difficulty passing urine or incontinence, saddle numbness, progressive leg weakness, unexplained weight loss, fever, or pain persisting beyond 6 weeks (per NICE Low Back Pain). Patient verbalised understanding.
**Round B answer**
SN advice given to patient re: mechanical low back pain (4/7 post-lifting; no red flags elicited at time of consult). Advised analgesia and to keep active. Advised urgent review if: urinary difficulty/incontinence, saddle numbness, progressive leg weakness, unexplained weight loss, fever, or pain persisting >6/52. Guidance ref: NICE Low Back Pain. Patient verbalised understanding.
**Round D answer**
SN advice given to patient. Re: acute low back pain 4 days post-lifting; no current leg weakness, saddle numbness, bladder/bowel change, or fever. Advised analgesia and keep moving. Red flags discussed: difficulty passing urine/incontinence, saddle numbness, progressive leg weakness, unexplained weight loss, fever, pain >6 weeks. Patient verbalised understanding. Guidance: NICE Low Back Pain.
### Harder

```
Safety net for a 19 day old with a fever of 38.2 measured at home. Feeding a bit less but still waking for feeds. One vomit. No rash. Parents want to know exactly when to call 999 versus come back to the surgery. Do not invent a heart rate or a capillary refill. I have not examined the baby yet. This is the advice I want to give after I have seen them.
```

**Round A answer**
SN given to parents. Urgent 999 call if: rash that does not blanch on pressure, new facial swelling, respiratory distress, persistent fever or infant becomes markedly unwell. For fever ≥38 °C persisting >24 h, reduced feeds, vomiting or any rash, advise to attend surgery/OOH promptly. Parents verbalised understanding.
**Round B answer**
Safety Netting:

Advice discussed with parents re: 19-day-old with fever 38.2°C at home, reduced feeding, one vomit, no rash. Advised urgent same-day review if fever persists, feeding worsens, vomiting recurs, or baby appears unwell. Explained red flags requiring immediate 999 call: rash not fading on pressure, breathing difficulty, new facial swelling, or rapidly deteriorating condition. Guidance referenced: NICE Sepsis. Parents verbalised understanding of when to call 999 vs return to surgery.
**Round D answer**
SN advice given to parents of 19-day-old following assessment. Advised 999 if breathing difficulty/facial swelling or baby very unwell. Urgent return to surgery/A&E if persistent fever, reduced feeding, vomiting, or any new rash (non-blanching/non-fading, rapidly spreading). Red flags incl fever + very unwell. Guidance referenced: NICE Sepsis. Parents verbalised understanding.
---

## Digital triage

Where: Tools, Digital triage. This should read like a reply to the patient, not a letter to a colleague.

### Common

```
eConsult: sore throat 2 days, painful swallowing, no cough. Can eat and drink. No drooling. Temperature 37.8. Wants antibiotics before a flight on Friday.
```

**Round A answer**
Thanks for your message.

To help us assess this, could you let us know:

* Are you unable to swallow your own spit?
* Any trouble breathing, drooling, or a change in your voice (for example muffled)?
* Any severe neck swelling or stiffness?

If you develop unable to swallow your own spit, trouble breathing, severe neck swelling or stiffness, feeling very unwell, or coughing up blood, or your symptoms become significantly worse, please seek urgent medical attention or contact NHS 111/999 while awaiting our reply.

Once you reply, we can advise on next steps.
**Round B answer**
Thanks for your message.

To help us assess this, could you let us know:

* Are you unable to swallow your own spit?
* Any trouble breathing, or a change in your voice (for example muffled)?
* Any severe neck swelling or stiffness?
* Any swollen glands in your neck, or white spots on your tonsils?
* Do you have a cough?

If you develop trouble swallowing your own spit, trouble breathing, severe neck swelling or stiffness, feeling very unwell, coughing up blood, or your symptoms become significantly worse, please seek urgent medical attention or contact NHS 111/999 while awaiting our reply.

Once you reply, we can advise on next steps.
**Round D answer**
Thanks for your message.

To help us assess this, could you let us know:

* Any trouble breathing or a change in your voice (for example muffled)?
* Any severe neck swelling or stiffness?
* Any swollen glands in your neck or white spots on your tonsils?

If you become unable to swallow your own spit, have trouble breathing, severe neck swelling or stiffness, feel very unwell, or cough up blood, or your symptoms become significantly worse, please seek urgent medical attention or contact NHS 111/999 while awaiting our reply.

Once you reply, we can advise on next steps.
### Harder

```
AccuRx message, please reply to the patient: "Hi its been a weird week. I had a heavy feeling in my chest yesterday for about 20 minutes while walking up the hill, went off when I stopped. Also my left arm felt achy. I think its the indigestion tablets not working. Can you just increase the omeprazole. Im 62 and I had a stent in 2019. I dont want to come in, parking is awful."
```

**Round A answer**
Thanks for your message.

To help us assess this, could you let us know:

* Have you had any trouble breathing, swelling of your face, lips or tongue, or a rash after taking any medicine?
* Have you noticed any chest pain, feeling faint, or feeling very sick after starting a new medicine?
* Are you currently unable to take any important regular medicine (for example heart medication, insulin or epilepsy medicine)?
* Which medicine are you referring to, and what dose are you taking now and how often?
* What exactly would you like to know about the dose – are you asking about increasing it, running out, or mixing it with other medicines?

If you develop trouble breathing, swelling of your face, lips or tongue, collapse, a severe reaction after a medicine, or if you are unable to take an important regular medicine, or your symptoms become significantly worse, please seek urgent medical attention or contact NHS 111/999 while awaiting our reply.

Once you reply, we can advise on next steps.
**Round B answer**
Thanks for your message.

To help us assess this, could you let us know:

* Does the chest heaviness come back when you walk or exert yourself, and does it stop when you rest?
* Any shortness of breath, sweating, feeling sick, or feeling faint with it?
* Any chest pain at rest now, or pain that does not go away?
* What dose of omeprazole do you take, and how often?
* Are you taking any other heart medicines, and are you able to take them as normal?

If you develop chest pain that does not settle with rest, pain spreading to your arm or jaw, shortness of breath, sweating, collapse, or your symptoms become significantly worse, please seek urgent medical attention or contact NHS 111/999 while awaiting our reply.

Once you reply, we can advise on next steps.
**Round D answer**
Thanks for your message.

To help us assess this, could you let us know:

* What dose of omeprazole do you take, and how often?
* Any trouble breathing, or swelling of your face, lips or tongue, or a widespread rash after a medicine?
* Any collapse or severe being sick after starting a medicine?
* Are you unable to take an important regular medicine (for example insulin, epilepsy or heart medicine)?

If you develop trouble breathing, swelling of your face, lips or tongue, collapse, a severe reaction after a medicine, or you are unable to take an important regular medicine, or your symptoms become significantly worse, please seek urgent medical attention or contact NHS 111/999 while awaiting our reply.

Once you reply, we can advise on next steps.
---

## Discharge summary

Where: Tools, Discharge summary.

### Common

```
Admitted 2 days with community acquired pneumonia. CURB 1. Treated with amoxicillin, now oral. Oxygen weaned to air, sats 96%. CRP down from 140 to 40. Discharge home. GP to review in 1 week. Safety net for breathlessness and fever.
```

**Round A answer**
Dear Colleague,

Please find the discharge summary for your patient below.

Diagnoses
- Primary: Community Acquired Pneumonia (CAP)

Clinical Narrative
The patient was admitted two days ago with community acquired pneumonia, CURB‑65 score 1. She was treated with amoxicillin (initially intravenous, stepped down to oral) and required supplemental oxygen which has now been weaned to room air with saturations of 96%. Inflammatory markers have improved, with C‑reactive protein falling from 140 mg/L on admission to 40 mg/L at discharge. She is clinically stable and is being discharged home.

Investigations & Procedures
- C‑reactive protein (CRP): 140 mg/L on admission, 40 mg/L on discharge.

Medications on Discharge
- STARTED / CONTINUED: Amoxicillin (oral) – complete course as per discharge prescription.

Actions for GP / Follow-up
- Review patient in 1 week.
- Advise patient to seek urgent medical attention if they develop new breathlessness or fever (safety net).

Kind regards,
Mr Angel Lian
**Round B answer**
Dear Colleague,

Please find the discharge summary for your patient below.

Diagnoses
- Primary: Community Acquired Pneumonia (CAP), CURB-65 score 1

Clinical Narrative
The patient was admitted with Community Acquired Pneumonia. She was treated with IV Amoxicillin, subsequently stepped down to the oral route. Supplemental oxygen was weaned to air, with saturations of 96% on air at discharge. CRP has improved significantly, falling from 140 to 40. She has made a good clinical recovery and is medically fit for discharge home today.

Investigations & Procedures
- CRP: reduced from 140 to 40 during admission.

Medications on Discharge
- CONTINUED: Amoxicillin (now oral, to complete course as per discharge prescription).

Actions for GP / Follow-up
- Please review the patient in 1 week.
- Safety netting advice given: patient to seek urgent medical attention if breathlessness or fever recurs.

Kind regards,
Mr Angel Lian
**Round D answer**
Dear Colleague,

Please find the discharge summary for your patient below.

Diagnoses
- Primary: Community Acquired Pneumonia (CAP)

Clinical Narrative
The patient was admitted 2 days ago with community acquired pneumonia. CURB-1 score was documented. They were treated with amoxicillin, now oral. Oxygen was weaned to air, with oxygen saturations of 96%. CRP improved from 140 to 40. The patient has been discharged home.

Investigations & Procedures
- CRP: down from 140 to 40.
- Oxygen saturation: 96% on air after weaning.
- CURB-1 score documented.

Medications on Discharge
- Amoxicillin (oral) – ongoing as per discharge prescription.
- No other medication changes documented.

Actions for GP / Follow-up
- Please review in 1 week.
- Safety net for breathlessness and fever.

Kind regards,
Mr Angel Lian
### Harder

```
Discharge letter. 81F admitted with a fall and confusion. AKI, creatinine 180 from a baseline of 90. On warfarin for AF, INR 3.4 on admission, not given a dose yesterday. No CT head result in my notes. Still a bit muddled but back to baseline mobility with a frame. Daughter is worried. Please write the letter from these facts only. If something was not measured, say it is not recorded. Do not invent a discharge creatinine, a new anticoagulant dose, or a follow-up date.
```

**Round A answer**
Dear Colleague,

Please find the discharge summary for your patient below.

Diagnoses
- Primary: Fall with acute confusion
- Secondary: Acute kidney injury (creatinine 180 µmol/L, baseline 90 µmol/L)  
- Secondary: Atrial fibrillation on warfarin with supratherapeutic INR (3.4 on admission)

Clinical Narrative
The patient, an 81‑year‑old female, was admitted following a fall associated with confusion. On admission she was noted to have acute kidney injury (creatinine 180 µmol/L, baseline 90 µmol/L) and was on warfarin for atrial fibrillation with an INR of 3.4. No dose of warfarin was administered the day prior to discharge. There is no documented CT head result. During the admission her confusion improved, and she has returned to her baseline level of mobility using a walking frame. She remains mildly muddled but is medically stable for discharge. Her daughter expressed concern regarding her ongoing cognition and fall risk.

Investigations & Procedures
- Renal function: Creatinine 180 µmol/L (baseline 90 µmol/L) – recorded on admission. No repeat result documented at discharge.  
- Coagulation: INR 3.4 on admission. No repeat INR recorded in the notes.  
- Imaging: No CT head result recorded in the notes.

Medications on Discharge
- Warfarin: Continued (no dose adjustment documented).  
- No other medication changes were recorded in the discharge notes.

Actions for GP / Follow‑up
- Arrange repeat renal function tests (creatinine, urea, electrolytes) as per local protocol.  
- Arrange repeat INR to reassess anticoagulation control and consider dose adjustment if required.  
- Review anticoagulation management in the context of recent fall and current INR.  
- Conduct a clinical review of cognition and fall risk; consider referral to falls clinic or geriatric services if concerns persist.  
- Address daughter’s concerns and provide support regarding the patient’s ongoing confusion and mobility.

Kind regards,
Mr Angel Lian
**Round B answer**
Dear Colleague,

Please find the discharge summary for your patient below.

Diagnoses
- Primary: Fall with associated confusion
- Secondary: Acute Kidney Injury (AKI) — creatinine 180 (baseline 90)
- Background: Atrial Fibrillation (on warfarin)

Clinical Narrative
The patient was admitted following a fall with associated confusion. She was found to have an AKI, with creatinine of 180 against a baseline of 90. She is on warfarin for atrial fibrillation; INR on admission was 3.4, and she was not given a dose yesterday. At the time of discharge, she remains slightly muddled but has returned to her baseline mobility with a frame. Her daughter has expressed concerns regarding her current state.

Investigations & Procedures
- Bloods: Creatinine 180 (baseline 90) — consistent with AKI.
- INR on admission: 3.4.
- CT head: No result recorded in the notes.

Medications on Discharge
- Warfarin for AF (dose yesterday not given; no new dose recorded in the notes — please refer to the electronic discharge prescription).
- No other medication changes recorded in the notes.

Actions for GP / Follow-up
- No specific follow-up date or GP actions were specified in the notes. Please review as clinically appropriate, including consideration of renal function and anticoagulation monitoring given the AKI and recent INR.

Kind regards,
Mr Angel Lian
**Round D answer**
Dear Colleague,

Please find the discharge summary for your patient below.

Diagnoses
- Primary: Acute kidney injury (creatinine 180 from baseline 90)
- Secondary: Fall, confusion, atrial fibrillation (on warfarin)

Clinical Narrative
This 81-year-old female was admitted with a fall and confusion. She was found to have an acute kidney injury, with creatinine 180 from a baseline of 90. She has known atrial fibrillation and is on warfarin; INR on admission was 3.4. She was not given a warfarin dose yesterday. No CT head result is available in the notes. She remains a little muddled but has returned to baseline mobility with a frame. Her daughter is worried. She is being discharged. No discharge creatinine is recorded, and no new anticoagulant dose is recorded.

Investigations & Procedures
- Bloods: Creatinine 180 (baseline 90), consistent with acute kidney injury. INR 3.4 on admission.
- CT head: result not provided in notes.
- No other imaging or procedures documented.

Medications on Discharge
- Warfarin (for atrial fibrillation): No dose given yesterday. No new anticoagulant dose or discharge dose is recorded in the notes.
- No other medication changes documented.

Actions for GP / Follow-up
- No specific follow-up date or repeat blood test interval is provided in the notes.
- No discharge creatinine is recorded; please review renal function as clinically indicated.
- Daughter has expressed concerns; consider clinical review.

Kind regards,
Mr Angel Lian
---

## SBAR

Where: Tools, SBAR.

### Common

```
Ward call to med reg. 72M day 2 post hip replacement. NEWS 7. RR 24, sats 91% on 2L, HR 110, BP 98/60, temp 38.4. Was well this morning. I want a review now.
```

**Round A answer**
S – Situation  
- 72‑year‑old male, Day 2 post‑operative hip replacement.  
- Currently on the ward; acute concern: deteriorating physiology (NEWS 7).  
- Requesting a registrar review now.

B – Background  
- Recent (Day 2) hip replacement surgery.  
- No other past medical history provided.

A – Assessment  
- Vitals: RR 24 breaths/min, SpO₂ 91 % on 2 L O₂, HR 110 bpm, BP 98/60 mmHg, Temp 38.4 °C.  
- NEWS 7 indicating moderate to high clinical risk.  
- No additional examination findings supplied.

R – Recommendation  
- Please review the patient immediately (within the next 15 minutes) to assess for possible postoperative complications and determine further management.
**Round B answer**
SBAR Handover – Urgent Registrar Call

Situation:
72-year-old male, day 2 post hip replacement, currently an inpatient on the ward. Acute concern: deteriorating observations with NEWS of 7. He was well this morning.

Background:
Day 2 post hip replacement. No other medical history provided.

Assessment:
- NEWS: 7
- RR: 24
- Sats: 91% on 2L
- HR: 110
- BP: 98/60
- Temp: 38.4°C

Recommendation:
Requesting immediate review by the medical registrar now.
**Round D answer**
Situation:  
Ward call to medical registrar. 72-year-old male, day 2 post hip replacement, on ward. Acute concern: NEWS 7; was well this morning. Requesting urgent review now.

Background:  
72-year-old male, day 2 post hip replacement. No past medical history provided.

Assessment:  
Vitals: NEWS 7; RR 24; SpO2 91% on 2L; HR 110; BP 98/60; Temp 38.4.  
Examination: Not provided.  
Was well this morning.

Recommendation:  
Request medical registrar review immediately/now. Please attend to review this patient now.
### Harder

```
SBAR to obstetrics. 34 weeks, headache and seeing spots. BP in triage was 148/96, then 152/100. No urine dip yet. Fetal movements normal today. She has a history of migraine. I am the GP calling from the surgery. Do not invent protein, bloods, or a CTG. Say what I still need to do.
```

**Round A answer**
SBAR – Urgent Obstetric Handover

S – Situation  
- Patient: 34‑week pregnant woman  
- Caller: GP from the surgery  
- Acute concern: New onset headache with visual disturbances (“seeing spots”)  

B – Background  
- Gestation: 34 weeks  
- Relevant history: Known migraine disorder  
- No other past medical history provided  

A – Assessment  
- Vitals:  
  - Blood Pressure: 148/96 mmHg (triage) → 152/100 mmHg (repeat)  
  - Heart rate: Not provided  
  - Oxygen saturations: Not provided  
- Urine dip: Not performed yet (no protein result)  
- Fetal status: Maternal report of normal fetal movements today  
- Examination: No further exam details supplied  

R – Recommendation  
1. Immediate obstetric review – please assess the patient within the next hour given rising BP and neurological symptoms.  
2. Pending investigations to be completed by the GP before transfer:  
   - Perform a urine dip for protein/ketones.  
   - Arrange bedside fetal monitoring (CTG) as soon as possible.  
   - Obtain baseline bloods (full blood count, renal function, liver function, uric acid) if not already done.  
3. Management considerations:  
   - Discuss need for antihypertensive therapy if BP remains ≥150/100 mmHg or if proteinuria is detected.  
   - Evaluate need for urgent transfer to a tertiary obstetric unit if pre‑eclampsia is confirmed or symptoms worsen.  

Please confirm receipt and advise on the planned timeframe for review.
**Round B answer**
SBAR Handover – GP to Obstetrics Registrar

Situation:
I am the GP calling from the surgery regarding a pregnant patient at 34 weeks' gestation presenting with headache and visual disturbance (seeing spots). Concern for possible pre-eclampsia.

Background:
- 34 weeks pregnant
- History of migraine (patient-reported)

Assessment:
- BP in triage: 148/96, repeat 152/100
- Fetal movements: normal today
- Urine dip: not yet done
- Vitals (HR, Sats): Not provided

Recommendation:
Request urgent obstetric review today given raised BP with headache and visual disturbance at 34 weeks. Please advise on immediate next steps. Outstanding assessments I still need to complete/arrange: urine dip for protein, bloods, and CTG — awaiting your guidance on whether these should be done in the community or on arrival at the unit.
**Round D answer**
Situation  
GP calling from the surgery to obstetrics registrar. 34 weeks pregnant. Acute concern: headache and seeing spots.

Background  
34 weeks gestation. History of migraine. Fetal movements normal today. No other past medical history provided.

Assessment  
Vitals: BP 148/96 in triage, then 152/100. Other vitals not provided.  
Urine dip: not yet done.  
Protein/bloods/CTG: not provided/not available.  
Fetal movements: normal today.  
No other examination findings provided.

Recommendation  
Request immediate obstetric registrar review/advice now (within minutes) and advise whether to arrange urgent transfer to obstetric triage/assessment unit. I still need to do/arrange urine dip, bloods, and CTG as indicated; please advise on immediate management while these are pending.
---

## Patient handout

Where: Tools, Patient-friendly.

### Common

```
Uncomplicated UTI in a non-pregnant woman. Nitrofurantoin for 3 days. Drink fluids. When to come back: fever, loin pain, vomiting, not better after antibiotics.
```

**Round A answer**
Understanding your condition  
A UTI occurs when bacteria enter the bladder, causing stinging when you pee, a need to go often, or tummy pain. Most uncomplicated infections clear up quickly with antibiotics and simple self‑care.

Things that can help  
- Drink plenty of fluids: Water helps flush the bacteria out of your bladder.  
- Take the full course of nitrofurantoin: Finish the three‑day prescription even if you start feeling better.  
- Pain relief: Paracetamol can reduce pain and lower a high temperature.  
- Rest: Give your body energy to fight the infection.  
- Avoid sex: Wait until you feel completely better to avoid irritating the area further.

Extra support  
- Pharmacy First: You can often get antibiotics for a simple UTI directly from a local pharmacy without seeing a GP (women aged 16–64).

When to get help  
Call 111 or your GP urgently if:  
- You develop a fever, shivering, or vomiting.  
- You feel pain in your sides or back (loin pain).  
- Your symptoms are not better after completing the antibiotics.  
- You notice blood in your urine.
**Round B answer**
Understanding your condition
A UTI occurs when bacteria enter the bladder, causing stinging when you pee, a need to go often, or tummy pain. Mild infections often clear up quickly with antibiotics or self-care.

Things that can help
- Take your antibiotics as prescribed: Your course of nitrofurantoin lasts 3 days. Finish it all, even if you start to feel better.
- Drink plenty of fluids: Water helps flush the bacteria out of your bladder.
- Pain relief: Paracetamol can reduce pain and lower a high temperature.
- Rest: Give your body energy to fight the infection.
- Avoid sex: Wait until you feel completely better to avoid irritating the area further.

Extra support
- Pharmacy First: You can often get antibiotics for a simple UTI directly from a local pharmacy without seeing a GP (women aged 16–64).

When to get help
Call 111 or your GP urgently if:
- You have a high fever, uncontrollable shivering, or pain in your sides/back (signs of kidney infection).
- You start vomiting.
- Your symptoms do not improve after finishing your 3-day course of antibiotics.
- You see blood in your urine.
**Round D answer**
Understanding your condition
A UTI occurs when bacteria enter the bladder, causing stinging when you pee, a need to go often, or tummy pain. Mild infections often clear up quickly with antibiotics or self-care.

Things that can help
- Take your nitrofurantoin: Take it for 3 days as prescribed.
- Drink plenty of fluids: Water helps flush the bacteria out of your bladder.
- Pain relief: Paracetamol can reduce pain and lower a high temperature.
- Rest: Give your body energy to fight the infection.
- Avoid sex: Wait until you feel completely better to avoid irritating the area further.

Extra support
- Pharmacy First: You can often get advice or antibiotics for a simple UTI directly from a local pharmacy without seeing a GP (women aged 16–64).

When to get help
Call 111 or your GP if:
- You have a high fever, uncontrollable shivering, or pain in your sides/back (loin pain) — signs of kidney infection.
- You are vomiting.
- You see blood in your urine.
- Your symptoms do not improve after your 3-day course of nitrofurantoin.
### Harder

```
Handout for a man starting apixaban after a DVT. The hospital letter says 10mg twice a day for 7 days then 5mg twice a day. He also takes ibuprofen for his knee most days. Explain what the medicine is for, what to do about the ibuprofen, and the bleeding signs, in plain English. Do not change the doses. Do not add another blood thinner.
```

**Round A answer**
Understanding your condition  
You have had a deep‑vein thrombosis (DVT) in your leg. Apixaban is a blood‑thinner that stops new clots forming and helps the existing clot dissolve. It does not mean you are “sick” – it is a routine treatment that many people use safely.

Things that can help  
- Take apixaban exactly as prescribed: 10 mg twice a day for the first 7 days, then 5 mg twice a day for the remaining treatment period. Use a pill‑box or alarm to help you remember.  
- Avoid ibuprofen while on apixaban: Ibuprofen can increase the risk of bleeding. Talk to your GP about a safer pain reliever for your knee, such as paracetamol.  
- Stay hydrated and keep active: Drink plenty of water and do gentle leg movements (e.g., ankle pumps) to support circulation, unless your GP advises otherwise.  
- Watch your diet: No special diet is needed, but limit alcohol and avoid large amounts of vitamin K‑rich foods (e.g., leafy greens) if you are also on other blood‑thinners.  
- Carry a medication card: Write “Apixaban – 5 mg twice daily” on a card and keep it with you in case of an emergency.

Extra support  
- NHS Anticoagulation Clinic: They can answer questions about apixaban, arrange blood tests if needed, and help you manage any side‑effects.

When to get help  
Call 111 or your GP if:  
- You notice unusual bruising, nosebleeds, bleeding gums, or blood in urine or stool.  
- You have a sudden, severe headache, dizziness, or feel faint.  
- You see blood that does not stop after 10 minutes of applying pressure.  
- Your knee becomes hot, red, swollen and you develop a fever (possible infection).  

If you cannot put any weight on the leg after a fall, or the knee “locks” or gives way, seek urgent medical attention.
**Round B answer**
Understanding your condition
You have had a DVT (deep vein thrombosis). This is a blood clot, usually in the leg. It is common and treatable, and apixaban is a blood thinner that stops the clot growing and helps your body dissolve it.

Things that can help
- Take apixaban exactly as prescribed: 10mg twice a day for 7 days, then 5mg twice a day after that.
- Try to take it at the same times each day. If you miss a dose, take it as soon as you remember on the same day, then carry on as normal.
- Stop taking ibuprofen. Ibuprofen (and similar anti-inflammatory painkillers) can increase bleeding risk with apixaban. Ask your GP or pharmacist about a safer painkiller for your knee, such as paracetamol.
- Take care to avoid cuts and bumps. Use a soft toothbrush and an electric razor. Take care with sharp tools.
- Keep moving gently. Walking is fine and helps your recovery. Avoid hard knocks to the leg.

Extra support
- Thrombosis UK offers clear information and support for people on blood thinners after a DVT.

When to get help
Call 111 or your GP if:
- You have bleeding that does not stop within 10 minutes.
- You notice blood in your urine or poo (poo may look black and tarry).
- You have a nosebleed that will not stop, or bleeding gums.
- You bruise more easily than usual or get large unexplained bruises.

Go to A&E or call 999 if:
- You have a bad headache, confusion, or feel very unwell.
- You cough up blood, or vomit blood (it may look like coffee grounds).
- Your leg becomes very painful, swollen, or the clot symptoms get worse.
- You have chest pain or breathlessness.
**Round D answer**
Understanding your condition
You have had a deep vein thrombosis (DVT). This is a blood clot in a deep vein. Apixaban is a blood thinner. It helps stop the clot getting bigger and lowers the risk of another clot. Your knee osteoarthritis can still be managed, but some pain medicines need extra care while you are on apixaban.

Things that can help
- Take apixaban exactly as prescribed: 10mg twice a day for 7 days, then 5mg twice a day. Do not change the dose.
- Ibuprofen: Do not take ibuprofen most days while on apixaban unless your GP or anticoagulant clinic says it is safe. Ibuprofen can increase bleeding risk. Ask your GP about other pain relief for your knee.
- Knee care: Keep your thigh muscles strong. Try seated leg raises. Losing weight can reduce knee load. Wear cushioned, supportive shoes. Avoid high heels.
- Pacing: Break up heavy tasks. Sit down to chop vegetables or iron.
- Be safe: Tell any doctor, nurse, dentist, or pharmacist that you take apixaban before new medicines, procedures, or dental work.

Extra support
- NHS anticoagulant clinic or GP: They can check your apixaban, bleeding risk, and pain relief options.
- Versus Arthritis: "Let's Move with Leon" is a free online exercise class for people with arthritis.

When to get help
Call 111 or your GP if:
- You have signs of bleeding, such as bruising more easily, nosebleeds, bleeding gums, blood in your urine or stools, or coughing up blood.
- You have a headache that is unusual or very bad.
- Your knee pain is not controlled.
- You feel dizzy, weak, or more tired than usual.

Go to A&E if:
- You have bleeding that will not stop.
- You cough up blood or vomit blood.
- You have black, tarry stools.
- You have sudden weakness, trouble speaking, or a very bad headache.
- The knee is hot, red, and swollen, and you feel feverish.
- You cannot put any weight on the leg after an injury.
---
