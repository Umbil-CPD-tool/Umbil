import {
  DEFAULT_METRIC_CONFIG,
  EMPTY_INTERVENTION,
  EMPTY_REFLECTION,
  type QiaEntry,
  type QiaInterventionDetails,
  type QiaMetricConfig,
  type QiaProject,
  type QiaReflection,
  type QiaStatus,
  type QiaTemplateKey,
} from "./types";
import { QIA_STATUSES, QIA_TEMPLATE_KEYS } from "./types";

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export const normalizeMetricConfig = (value: unknown): QiaMetricConfig => {
  const row = asRecord(value);
  const type = row.type;
  return {
    type:
      type === "duration" || type === "compliance" || type === "score" || type === "count"
        ? type
        : DEFAULT_METRIC_CONFIG.type,
    primaryLabel:
      typeof row.primaryLabel === "string" && row.primaryLabel.trim()
        ? row.primaryLabel
        : DEFAULT_METRIC_CONFIG.primaryLabel,
    unit:
      typeof row.unit === "string" && row.unit.trim()
        ? row.unit
        : DEFAULT_METRIC_CONFIG.unit,
    secondaryLabel:
      typeof row.secondaryLabel === "string" ? row.secondaryLabel : undefined,
    categoryLabel:
      typeof row.categoryLabel === "string" ? row.categoryLabel : undefined,
    categoryQuickChips: Array.isArray(row.categoryQuickChips)
      ? row.categoryQuickChips
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 40))
          .slice(0, 8)
      : undefined,
    suggestedIntervention:
      typeof row.suggestedIntervention === "string" ? row.suggestedIntervention : undefined,
    lowerIsBetter:
      typeof row.lowerIsBetter === "boolean"
        ? row.lowerIsBetter
        : DEFAULT_METRIC_CONFIG.lowerIsBetter,
    measurableOutcomes:
      typeof row.measurableOutcomes === "string" ? row.measurableOutcomes : undefined,
    dataCollectionSchema:
      typeof row.dataCollectionSchema === "string" ? row.dataCollectionSchema : undefined,
    aiAssisted: row.aiAssisted === true,
    teamSharing: typeof row.teamSharing === "string" ? row.teamSharing : undefined,
    practiceMaintained:
      typeof row.practiceMaintained === "string" ? row.practiceMaintained : undefined,
  };
};

export const normalizeIntervention = (value: unknown): QiaInterventionDetails => {
  const row = asRecord(value);
  return {
    changeIntroduced:
      typeof row.changeIntroduced === "string"
        ? row.changeIntroduced
        : EMPTY_INTERVENTION.changeIntroduced,
    implementedOn:
      typeof row.implementedOn === "string"
        ? row.implementedOn
        : EMPTY_INTERVENTION.implementedOn,
    peopleAndResources:
      typeof row.peopleAndResources === "string"
        ? row.peopleAndResources
        : EMPTY_INTERVENTION.peopleAndResources,
    earlyBarriers:
      typeof row.earlyBarriers === "string"
        ? row.earlyBarriers
        : EMPTY_INTERVENTION.earlyBarriers,
  };
};

export const normalizeReflection = (value: unknown): QiaReflection => {
  const row = asRecord(value);
  return {
    dataShowed:
      typeof row.dataShowed === "string" ? row.dataShowed : EMPTY_REFLECTION.dataShowed,
    workedAndChallenges:
      typeof row.workedAndChallenges === "string"
        ? row.workedAndChallenges
        : EMPTY_REFLECTION.workedAndChallenges,
    sustainAndNext:
      typeof row.sustainAndNext === "string"
        ? row.sustainAndNext
        : EMPTY_REFLECTION.sustainAndNext,
  };
};

export const normalizeProject = (row: Record<string, unknown>): QiaProject => ({
  id: String(row.id),
  user_id: String(row.user_id),
  title: String(row.title ?? "Untitled QIA"),
  template_key: QIA_TEMPLATE_KEYS.includes(row.template_key as QiaTemplateKey)
    ? (row.template_key as QiaTemplateKey)
    : "custom",
  status: QIA_STATUSES.includes(row.status as QiaStatus)
    ? (row.status as QiaStatus)
    : "planning",
  role_label: typeof row.role_label === "string" ? row.role_label : null,
  problem: typeof row.problem === "string" ? row.problem : null,
  smart_aim: typeof row.smart_aim === "string" ? row.smart_aim : null,
  metric_config: normalizeMetricConfig(row.metric_config),
  target_sample_size: Number(row.target_sample_size) || 10,
  intervention_details: normalizeIntervention(row.intervention_details),
  reflection: normalizeReflection(row.reflection),
  consent_shared: Boolean(row.consent_shared),
  consent_at: typeof row.consent_at === "string" ? row.consent_at : null,
  consent_version: typeof row.consent_version === "string" ? row.consent_version : null,
  current_step: Number(row.current_step) || 1,
  created_at: String(row.created_at ?? new Date().toISOString()),
  updated_at: String(row.updated_at ?? new Date().toISOString()),
});

export const normalizeEntry = (row: Record<string, unknown>): QiaEntry => ({
  id: String(row.id),
  project_id: String(row.project_id),
  user_id: String(row.user_id),
  cycle: row.cycle === "post" ? "post" : "baseline",
  case_number: Number(row.case_number) || 1,
  value_numeric: Number(row.value_numeric) || 0,
  secondary_value:
    row.secondary_value === null || row.secondary_value === undefined
      ? null
      : Number(row.secondary_value),
  category_label: typeof row.category_label === "string" ? row.category_label : null,
  note: typeof row.note === "string" ? row.note : null,
  logged_at: String(row.logged_at ?? new Date().toISOString()),
});
