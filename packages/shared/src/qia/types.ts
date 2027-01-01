export const QIA_STATUSES = [
  "planning",
  "baseline",
  "intervention",
  "remeasurement",
  "completed",
] as const;

export type QiaStatus = (typeof QIA_STATUSES)[number];

export const QIA_TEMPLATE_KEYS = [
  "referral_writer",
  "clinical_query",
  "custom",
] as const;

export type QiaTemplateKey = (typeof QIA_TEMPLATE_KEYS)[number];

export const QIA_METRIC_TYPES = [
  "duration",
  "compliance",
  "score",
  "count",
] as const;

export type QiaMetricType = (typeof QIA_METRIC_TYPES)[number];

export const QIA_CYCLES = ["baseline", "post"] as const;
export type QiaCycle = (typeof QIA_CYCLES)[number];

export const QIA_STATUS_LABELS: Record<QiaStatus, string> = {
  planning: "Planning",
  baseline: "Baseline (Cycle 1)",
  intervention: "Intervention",
  remeasurement: "Re-measurement (Cycle 2)",
  completed: "Completed",
};

export const QIA_METRIC_LABELS: Record<QiaMetricType, string> = {
  duration: "Duration (minutes)",
  compliance: "Yes/No Compliance (%)",
  score: "Numeric Score (1-5)",
  count: "Count",
};

export type QiaMetricConfig = {
  type: QiaMetricType;
  primaryLabel: string;
  unit: string;
  secondaryLabel?: string;
  categoryLabel?: string;
  categoryQuickChips?: string[];
  suggestedIntervention?: string;
  lowerIsBetter: boolean;
  measurableOutcomes?: string;
  dataCollectionSchema?: string;
  aiAssisted?: boolean;
  teamSharing?: string;
  practiceMaintained?: string;
};

export type QiaInterventionDetails = {
  changeIntroduced: string;
  implementedOn: string;
  peopleAndResources: string;
  earlyBarriers: string;
};

export type QiaReflection = {
  dataShowed: string;
  workedAndChallenges: string;
  sustainAndNext: string;
};

export type QiaProject = {
  id: string;
  user_id: string;
  title: string;
  template_key: QiaTemplateKey;
  status: QiaStatus;
  role_label: string | null;
  problem: string | null;
  smart_aim: string | null;
  metric_config: QiaMetricConfig;
  target_sample_size: number;
  intervention_details: QiaInterventionDetails;
  reflection: QiaReflection;
  consent_shared: boolean;
  consent_at: string | null;
  consent_version: string | null;
  current_step: number;
  created_at: string;
  updated_at: string;
};

export type QiaEntry = {
  id: string;
  project_id: string;
  user_id: string;
  cycle: QiaCycle;
  case_number: number;
  value_numeric: number;
  secondary_value: number | null;
  category_label: string | null;
  note: string | null;
  logged_at: string;
};

export type QiaTemplate = {
  key: QiaTemplateKey;
  title: string;
  featured: boolean;
  umbilImpact: boolean;
  summary: string;
  roleLabel: string;
  problem: string;
  smartAim: string;
  metricConfig: QiaMetricConfig;
  targetSampleSize: number;
  suggestedIntervention: string;
  categoryPlaceholder: string;
  categoryQuickChips: string[];
};

export const EMPTY_INTERVENTION: QiaInterventionDetails = {
  changeIntroduced: "",
  implementedOn: "",
  peopleAndResources: "",
  earlyBarriers: "",
};

export const EMPTY_REFLECTION: QiaReflection = {
  dataShowed: "",
  workedAndChallenges: "",
  sustainAndNext: "",
};

export const DEFAULT_METRIC_CONFIG: QiaMetricConfig = {
  type: "duration",
  primaryLabel: "Time per case",
  unit: "minutes",
  lowerIsBetter: true,
};
