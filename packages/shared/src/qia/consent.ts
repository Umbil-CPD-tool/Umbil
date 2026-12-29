import { QIA_IMPACT_CONSENT_VERSION } from "./gating";
import { compareCycles } from "./stats";
import { isUmbilImpactTemplate } from "./templates";
import type { QiaEntry, QiaMetricConfig, QiaProject } from "./types";

export type AnonymisedImpactPayload = {
  template_key: "referral_writer" | "clinical_query";
  role_label: string | null;
  baseline_n: number;
  post_n: number;
  baseline_mean: number | null;
  post_mean: number | null;
  pct_change: number | null;
  metric_unit: string | null;
  consent_version: string;
};

const PII_PATTERN =
  /@|nhs|chi\b|date of birth|\bdob\b|\b\d{3}\s?\d{3}\s?\d{4}\b/i;

const safeRole = (value: string | null | undefined): string | null => {
  const role = String(value ?? "").trim();
  if (!role) return null;
  if (PII_PATTERN.test(role)) return null;
  return role.slice(0, 80);
};

export const buildAnonymisedImpactPayload = (
  project: Pick<QiaProject, "template_key" | "role_label" | "metric_config">,
  entries: QiaEntry[]
): AnonymisedImpactPayload | null => {
  if (!isUmbilImpactTemplate(project.template_key)) return null;
  if (project.template_key !== "referral_writer" && project.template_key !== "clinical_query") {
    return null;
  }

  const metric = project.metric_config as QiaMetricConfig;
  const comparison = compareCycles(entries, metric);

  return {
    template_key: project.template_key,
    role_label: safeRole(project.role_label),
    baseline_n: comparison.baseline.n,
    post_n: comparison.post.n,
    baseline_mean: comparison.baseline.mean,
    post_mean: comparison.post.mean,
    pct_change: comparison.percentChange,
    metric_unit: metric.unit ? String(metric.unit).slice(0, 40) : null,
    consent_version: QIA_IMPACT_CONSENT_VERSION,
  };
};

export const anonymisedPayloadContainsPii = (
  payload: AnonymisedImpactPayload,
  forbidden: string[]
): boolean => {
  const serialised = JSON.stringify(payload).toLowerCase();
  if (PII_PATTERN.test(serialised)) return true;
  return forbidden
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length >= 3)
    .some((item) => serialised.includes(item));
};

export const ANONYMISED_IMPACT_KEYS = [
  "template_key",
  "role_label",
  "baseline_n",
  "post_n",
  "baseline_mean",
  "post_mean",
  "pct_change",
  "metric_unit",
  "consent_version",
] as const;
