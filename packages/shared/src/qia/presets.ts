import type { QiaMetricConfig, QiaMetricType } from "./types";

export type QiaCustomPreset = {
  id: string;
  title: string;
  audience: string;
  summary: string;
  problem: string;
  smartAim: string;
  targetSampleSize: number;
  metricConfig: QiaMetricConfig;
};

export const QIA_CUSTOM_PRESETS: QiaCustomPreset[] = [
  {
    id: "vte_safety_bundle",
    title: "VTE / Clinical Safety Bundle Compliance",
    audience: "Ward Doctors · Nurses · Students",
    summary:
      "Audit and improve completion of a clinical safety bundle (e.g. VTE risk assessment within 24h, Sepsis 6, or NEWS2 escalation).",
    problem:
      "Newly admitted patients on the ward frequently miss documented VTE risk assessments within 24 hours of admission.",
    smartAim:
      "Increase documented VTE risk assessment compliance within 24 hours of admission to at least 90% within 4 weeks, measured across 10 consecutive baseline admissions and 10 post-intervention admissions.",
    targetSampleSize: 10,
    metricConfig: {
      type: "compliance",
      primaryLabel: "VTE assessment completed within 24h",
      unit: "%",
      secondaryLabel: "Documentation clarity (1-5)",
      categoryLabel: "Ward / Shift",
      categoryQuickChips: ["Day shift", "Night shift", "Weekend", "AMU"],
      suggestedIntervention:
        "Introduce a brief admission huddle prompt and VTE checklist reminder at clerking",
      lowerIsBetter: false,
      measurableOutcomes:
        "Primary: % of admissions with documented VTE assessment within 24h. Balancing: documentation clarity (1-5).",
      dataCollectionSchema:
        "Log 10 consecutive anonymised admissions in Cycle 1 and 10 in Cycle 2. Record Yes/No compliance and shift type.",
    },
  },
  {
    id: "discharge_handover",
    title: "Discharge Summary or Handover Quality",
    audience: "FY1/FY2 · Nurses · Medical Students",
    summary:
      "Score the completeness and clarity of discharge summaries, clinic letters, or shift handovers before and after a structured template.",
    problem:
      "Ward discharge summaries often omit key medication changes or GP follow-up actions, creating rework and safety risks.",
    smartAim:
      "Increase the mean discharge summary quality score to at least 4.2/5 within 4 weeks across 10 baseline and 10 post-intervention summaries using a structured checklist.",
    targetSampleSize: 10,
    metricConfig: {
      type: "score",
      primaryLabel: "Completeness score (1-5)",
      unit: "score",
      secondaryLabel: "Perceived clarity for GP (1-5)",
      categoryLabel: "Specialty / Team",
      categoryQuickChips: ["Medicine", "Surgery", "ED", "Paeds / O&G"],
      suggestedIntervention:
        "Introduce a 5-point discharge summary smart-phrase checklist for medication changes and follow-up",
      lowerIsBetter: false,
      measurableOutcomes:
        "Primary: mean completeness score (1-5). Balancing: clarity for primary care follow-up (1-5).",
      dataCollectionSchema:
        "Score 10 consecutive anonymised summaries in Cycle 1 and 10 in Cycle 2 using the same 1-5 rubric.",
    },
  },
  {
    id: "prescribing_safety",
    title: "Medication Reconciliation & Prescribing Safety",
    audience: "Pharmacists · Nurses · Doctors",
    summary:
      "Measure adherence to safe prescribing standards (e.g. antibiotic indication & review date, allergy status, or medicines reconciliation).",
    problem:
      "Inpatient antibiotic prescriptions frequently lack a documented indication and 48-72 hour review date on the drug chart.",
    smartAim:
      "Increase the proportion of antibiotic prescriptions with both indication and review date documented to at least 90% within 4 weeks across 10 baseline and 10 post-intervention charts.",
    targetSampleSize: 10,
    metricConfig: {
      type: "compliance",
      primaryLabel: "Indication & review date documented",
      unit: "%",
      secondaryLabel: "Chart legibility / ease of review (1-5)",
      categoryLabel: "Medication class",
      categoryQuickChips: ["Antibiotic", "Anticoagulant", "Opioid", "Insulin"],
      suggestedIntervention:
        "Add a prescribing prompt sticker / EPR reminder and 2-minute ward round review cue",
      lowerIsBetter: false,
      measurableOutcomes:
        "Primary: % of prescriptions meeting documentation standard. Balancing: ease of review (1-5).",
      dataCollectionSchema:
        "Audit 10 anonymised drug charts before and 10 after the intervention. Do not record patient identifiers.",
    },
  },
  {
    id: "patient_safety_netting",
    title: "Patient Education & Written Safety-Netting",
    audience: "GPs · Nurses · Midwives · Students",
    summary:
      "Track consistent delivery of written safety-netting, inhaler technique checks, or patient information leaflets.",
    problem:
      "Patients discharged from clinic or urgent care do not consistently receive clear written safety-netting instructions.",
    smartAim:
      "Increase documented written safety-netting provision to at least 85% within 4 weeks across 10 baseline and 10 post-intervention consultations.",
    targetSampleSize: 10,
    metricConfig: {
      type: "compliance",
      primaryLabel: "Written safety-netting provided",
      unit: "%",
      secondaryLabel: "Clinician confidence patient understood (1-5)",
      categoryLabel: "Consultation type",
      categoryQuickChips: ["Face-to-face", "Telephone", "Urgent / Same-day", "Discharge"],
      suggestedIntervention:
        "Use a ready-made written safety-netting template / SMS leaflet workflow at the end of consultation",
      lowerIsBetter: false,
      measurableOutcomes:
        "Primary: % of consultations with written safety-netting documented. Balancing: perceived patient understanding (1-5).",
      dataCollectionSchema:
        "Log 10 consecutive anonymised consultations per cycle with Yes/No compliance and consultation modality.",
    },
  },
  {
    id: "clinic_workflow",
    title: "Clinic, Triage or Handover Turnaround Time",
    audience: "GPs · Outpatient Nurses · AHPs",
    summary:
      "Time a recurring clinical workflow step (e.g. triage review, blood-results filing, or handover prep) before and after streamlining.",
    problem:
      "Routine administrative or clinical workflow tasks take longer than needed during busy shifts, creating backlog.",
    smartAim:
      "Reduce the median time per task by 20% within 4 weeks across 10 baseline and 10 post-intervention cases without reducing quality.",
    targetSampleSize: 10,
    metricConfig: {
      type: "duration",
      primaryLabel: "Time per task",
      unit: "minutes",
      secondaryLabel: "Self-rated quality / thoroughness (1-5)",
      categoryLabel: "Task category",
      categoryQuickChips: ["Routine", "Urgent", "Results", "Admin"],
      suggestedIntervention:
        "Introduce a standardised workflow checklist and dedicated batching slot",
      lowerIsBetter: true,
      measurableOutcomes:
        "Primary: median duration (minutes). Balancing: self-rated quality / thoroughness (1-5).",
      dataCollectionSchema:
        "Use the built-in case timer to log 10 consecutive anonymised tasks in Cycle 1 and 10 in Cycle 2.",
    },
  },
];

export const QIA_ROLE_SUGGESTIONS = [
  "GP / GP Registrar",
  "Hospital Doctor (FY / SHO / SpR)",
  "Nurse / Midwife",
  "Medical / Nursing Student",
  "Pharmacist / AHP",
] as const;

export const QIA_INTERVENTION_IDEAS = [
  "Bedside / ward checklist or visual reminder poster",
  "EPR smart-phrase or structured documentation template",
  "5-minute team huddle & brief teaching session",
  "Structured SBAR / handover proforma",
  "Written patient leaflet / SMS safety-netting workflow",
  "Dedicated digital workflow tool (e.g. Umbil)",
] as const;

export type SmartAimCheck = {
  specific: boolean;
  measurable: boolean;
  achievable: boolean;
  relevant: boolean;
  timeBound: boolean;
  score: number;
  tip: string;
};

/**
 * Lightweight IHI SMART aim heuristic so doctors, nurses, and students can
 * immediately see whether their aim includes a concrete measure, target, sample, and timeframe.
 */
export const evaluateSmartAim = (aim: string | null | undefined): SmartAimCheck => {
  const text = String(aim ?? "").trim();
  const specific = text.length >= 25;
  const measurable =
    /\b\d+(?:\.\d+)?\s*(?:%|\/5\b|(?:percent|min|minute|minutes|hour|hours|points?|cases?|patients?|admissions?|prescriptions?|referrals?|queries?)\b)/i.test(
      text
    );
  const achievable = /\b(?:cycle|baseline|consecutive|sample|audit|across\s+\d+|\d+\s+(?:baseline|post|cases?|patients?|admissions?|charts?|summaries|consultations?))\b/i.test(
    text
  );
  const relevant = /\b(?:improve|reduce|increase|raise|compliance|quality|time|safety|confidence|completeness|documentation|vte|sepsis|discharge|handover|referral|prescrib|patient|clinic|ward|workflow)\b/i.test(
    text
  );
  const timeBound = /\b(?:within|over|by|in)\s+(?:the\s+next\s+)?\d+\s*(?:day|days|week|weeks|month|months)\b|\b(?:202\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(
    text
  );

  const checks = [specific, measurable, achievable, relevant, timeBound];
  const score = checks.filter(Boolean).length;

  let tip = "Strong SMART aim — ready for Cycle 1 data collection.";
  if (!specific) {
    tip = "Write 1–2 specific sentences naming the process you want to improve.";
  } else if (!measurable) {
    tip = "Add a concrete numeric target (e.g. 'to at least 90%', 'by 20%', or 'to 4/5').";
  } else if (!timeBound) {
    tip = "Add a clear timeframe (e.g. 'within 4 weeks' or 'over 6 weeks').";
  } else if (!achievable) {
    tip = "Name your sample across both cycles (e.g. 'across 10 baseline and 10 post-intervention cases').";
  } else if (!relevant) {
    tip = "Clarify the clinical or workflow outcome (e.g. compliance, safety, quality, or time saved).";
  }

  return { specific, measurable, achievable, relevant, timeBound, score, tip };
};

export type InferredCustomPlan = {
  metricType: QiaMetricType;
  primaryLabel: string;
  unit: string;
  lowerIsBetter: boolean;
  secondaryLabel: string;
  smartAim: string;
  measurableOutcomes: string;
  dataCollectionSchema: string;
  suggestedIntervention: string;
};

/**
 * Infers sensible QI measure defaults & grammatical SMART aim copy from a plain-English problem
 * so nurses, doctors, pharmacists, and students immediately get a tailored plan (even without AI).
 */
export const inferCustomQiaPlan = (problem: string): InferredCustomPlan => {
  const clean = problem.trim().replace(/\.$/, "");
  const lower = clean.toLowerCase();

  const isComplianceSignal =
    /\b(miss|missed|missing|compliance|compliant|documented|documentation|vte|sepsis|bundle|checklist|audit|safety[- ]?net|allerg|reconciliation|within\s+\d+\s*(?:h|hr|hrs|hour|hours))\b/i.test(
      lower
    );
  const isDuration =
    !isComplianceSignal &&
    /\b(time|slow|delay|wait|waiting|minutes?|hours?|duration|turnaround|long|faster|speed|backlog)\b/i.test(
      lower
    );
  const isScore =
    /\b(quality|score|rating|confidence|satisfaction|clarity|completeness|handover|summary|summaries)\b/i.test(
      lower
    );
  const isCount =
    /\b(errors?|incidents?|falls?|omissions?|number of|how many|count|interruptions?|bleeps?)\b/i.test(
      lower
    );

  if (isDuration) {
    return {
      metricType: "duration",
      primaryLabel: "Time per case",
      unit: "minutes",
      lowerIsBetter: true,
      secondaryLabel: "Self-rated quality / confidence (1-5)",
      smartAim:
        "Reduce the median time per case by 20% within 4 weeks, measured across 10 consecutive baseline cases and 10 consecutive post-intervention cases without reducing quality.",
      measurableOutcomes:
        "Primary: median duration per case (minutes). Balancing: self-rated quality or confidence (1-5).",
      dataCollectionSchema:
        "Use the case timer to log 10 anonymised baseline cases (Cycle 1) and 10 post-intervention cases (Cycle 2) with optional category and brief note.",
      suggestedIntervention:
        "Introduce a standardised workflow checklist or template for this task",
    };
  }

  if (isScore && !/\b(miss|missed|missing|compliance|within \d+ ?h|vte|sepsis|documented|checklist)\b/i.test(lower)) {
    return {
      metricType: "score",
      primaryLabel: "Quality score (1-5)",
      unit: "score",
      lowerIsBetter: false,
      secondaryLabel: "Ease of workflow (1-5)",
      smartAim:
        "Increase the mean quality score to at least 4.2/5 within 4 weeks, measured across 10 consecutive baseline cases and 10 post-intervention cases using a consistent 1-5 rubric.",
      measurableOutcomes:
        "Primary: mean quality score (1-5). Balancing: ease of workflow (1-5).",
      dataCollectionSchema:
        "Score 10 anonymised cases in Cycle 1 and 10 in Cycle 2 using the same 1-5 criteria. Do not include patient identifiers.",
      suggestedIntervention:
        "Introduce a concise structured template or prompt checklist",
    };
  }

  if (isCount) {
    return {
      metricType: "count",
      primaryLabel: "Events per shift / case",
      unit: "count",
      lowerIsBetter: true,
      secondaryLabel: "Team workload score (1-5)",
      smartAim:
        "Reduce the mean number of recorded events per case/shift by 30% within 4 weeks across 10 baseline and 10 post-intervention observations.",
      measurableOutcomes:
        "Primary: mean count per observation. Balancing: perceived team workload (1-5).",
      dataCollectionSchema:
        "Log 10 anonymised observations in Cycle 1 and 10 in Cycle 2 using the same counting definition.",
      suggestedIntervention:
        "Introduce a targeted safety check and brief team huddle reminder",
    };
  }

  // Default for clinical audit / compliance problems (VTE, Sepsis, documentation, safety-netting)
  const labelHint = /vte/i.test(lower)
    ? "VTE assessment completed"
    : /sepsis/i.test(lower)
      ? "Sepsis bundle completed"
      : /antibiotic|antimicrobial/i.test(lower)
        ? "Antibiotic standard met"
        : /safety[- ]?net/i.test(lower)
          ? "Safety-netting documented"
          : /allerg/i.test(lower)
            ? "Allergy status documented"
            : "Standard met (Yes/No)";

  return {
    metricType: "compliance",
    primaryLabel: labelHint,
    unit: "%",
    lowerIsBetter: false,
    secondaryLabel: "Documentation clarity / confidence (1-5)",
    smartAim:
      `Increase compliance for "${labelHint}" to at least 90% within 4 weeks, measured across 10 consecutive baseline cases and 10 consecutive post-intervention cases.`,
    measurableOutcomes:
      `Primary: % of cases meeting "${labelHint}" (Yes/No). Balancing: documentation clarity or confidence (1-5).`,
    dataCollectionSchema:
      "Log 10 consecutive anonymised cases in Cycle 1 and 10 in Cycle 2 with Yes/No compliance, optional category, and brief note.",
    suggestedIntervention:
      "Introduce a brief team reminder prompt and structured documentation checklist",
  };
};
