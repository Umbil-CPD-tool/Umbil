import type { QiaTemplate, QiaTemplateKey } from "./types";

export const QIA_TEMPLATES: QiaTemplate[] = [
  {
    key: "referral_writer",
    title: "Evaluating AI-Assisted Referral Writing Efficiency",
    featured: true,
    umbilImpact: true,
    summary:
      "Measure how long a referral letter takes, and how complete it feels, before and after using Umbil Referral Writer.",
    roleLabel: "GP",
    problem:
      "Referral letters take longer than they should during a busy clinic, and the finished letter is not always complete enough to send without further editing.",
    smartAim:
      "Reduce the median time to produce a complete referral letter from the current baseline to a 20% lower median within 4 weeks, measured across 10 consecutive baseline referrals and 10 consecutive referrals after introducing Umbil Referral Writer.",
    metricConfig: {
      type: "duration",
      primaryLabel: "Time per referral",
      unit: "minutes",
      secondaryLabel: "Self-rated completeness (1-5)",
      categoryLabel: "Referral type/category",
      lowerIsBetter: true,
      measurableOutcomes:
        "Primary: median time per referral (minutes). Balancing: self-rated completeness (1-5).",
      dataCollectionSchema:
        "Log 10 consecutive routine or urgent referrals per cycle. Do not enter patient identifiers.",
    },
    targetSampleSize: 10,
    suggestedIntervention:
      "Introduce Umbil Referral Writer into routine referral workflow",
    categoryPlaceholder: "e.g. Routine, Urgent, 2WW",
    categoryQuickChips: ["Routine", "Urgent", "2WW", "Advice & Guidance"],
  },
  {
    key: "clinical_query",
    title: "Clinical Query & Guideline Lookup Efficiency",
    featured: false,
    umbilImpact: true,
    summary:
      "Measure time and confidence when resolving a clinical query, before and after a structured lookup routine.",
    roleLabel: "GP",
    problem:
      "Looking up a guideline or answering a clinical query during clinic is slower and less consistent than it needs to be, which delays decisions and follow-up.",
    smartAim:
      "Reduce the median time to resolve a routine clinical query by 20% and raise mean self-rated confidence from baseline to at least 4/5 within 4 weeks, measured across 10 baseline queries and 10 queries after introducing a structured lookup routine.",
    metricConfig: {
      type: "duration",
      primaryLabel: "Time to resolve query",
      unit: "minutes",
      secondaryLabel: "Self-rated confidence (1-5)",
      categoryLabel: "Query type/category",
      lowerIsBetter: true,
      measurableOutcomes:
        "Primary: median time to resolve a routine query (minutes). Balancing: self-rated confidence (1-5).",
      dataCollectionSchema:
        "Log 10 consecutive routine clinical queries per cycle. Do not enter patient identifiers.",
    },
    targetSampleSize: 10,
    suggestedIntervention:
      "Use a structured Umbil lookup routine for clinical queries during clinic",
    categoryPlaceholder: "e.g. Prescribing, NICE guideline, Differential",
    categoryQuickChips: ["Prescribing", "NICE / SIGN guideline", "Differential", "Test result"],
  },
  {
    key: "custom",
    title: "Custom QIA",
    featured: false,
    umbilImpact: false,
    summary:
      "Describe a local problem in one or two sentences. An AI helper can draft a SMART aim and measures that you can edit.",
    roleLabel: "",
    problem: "",
    smartAim: "",
    metricConfig: {
      type: "duration",
      primaryLabel: "Time per case",
      unit: "minutes",
      lowerIsBetter: true,
    },
    targetSampleSize: 10,
    suggestedIntervention: "",
    categoryPlaceholder: "e.g. Clinic type or case category",
    categoryQuickChips: [],
  },
];

export const LEGACY_CLINICAL_QUERY_SMART_AIM =
  "Reduce the median time to resolve a routine clinical query by 20% and raise median self-rated confidence from baseline to at least 4/5 within 4 weeks, measured across 10 baseline queries and 10 queries after introducing a structured lookup routine.";

export const qiaRoleLabelFromProfile = (
  grade: string | null | undefined,
  templateRole: string
): string | null => {
  const fromProfile = String(grade ?? "").trim();
  if (fromProfile) return fromProfile.slice(0, 80);
  const fallback = templateRole.trim();
  return fallback || null;
};

export const getQiaTemplate = (key: string): QiaTemplate =>
  QIA_TEMPLATES.find((template) => template.key === key) ?? QIA_TEMPLATES[2];

export const isUmbilImpactTemplate = (key: string): boolean =>
  getQiaTemplate(key).umbilImpact;

export const isQiaTemplateKey = (value: unknown): value is QiaTemplateKey =>
  value === "referral_writer" || value === "clinical_query" || value === "custom";
