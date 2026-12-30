import type { CycleComparison } from "./stats";
import { formatPercent, formatStat } from "./stats";
import { inferCustomQiaPlan, type InferredCustomPlan } from "./presets";

export type QiaCoachMode =
  | "draft_plan"
  | "refine_aim"
  | "data_summary"
  | "reflection_questions"
  | "polish_wording";

export type DraftPlanFallback = InferredCustomPlan;

export const fallbackDraftPlan = (problem: string): DraftPlanFallback =>
  inferCustomQiaPlan(problem);

export const fallbackRefineAim = (smartAim: string): { critique: string; suggestedRewrite: string } => {
  const current = smartAim.trim() || "your current aim";
  return {
    critique: `Check that "${current}" names a specific measure, a numeric target, a sample size across Cycle 1 and Cycle 2, and a clear timeframe.`,
    suggestedRewrite:
      "Increase compliance with the target clinical standard to at least 90% within 4 weeks, measured across 10 consecutive baseline cases and 10 consecutive post-intervention cases.",
  };
};

export const fallbackDataSummary = (comparison: CycleComparison, unit: string): string => {
  if (comparison.baseline.n === 0 || comparison.post.n === 0) {
    return "A Cycle 1 versus Cycle 2 summary needs at least one logged case in each cycle.";
  }
  return [
    `Cycle 1 n=${comparison.baseline.n}, ${comparison.headlineLabel.toLowerCase()} ${formatStat(comparison.baselineHeadline)} ${unit}.`,
    `Cycle 2 n=${comparison.post.n}, ${comparison.headlineLabel.toLowerCase()} ${formatStat(comparison.postHeadline)} ${unit}.`,
    `Mean ${formatStat(comparison.baseline.mean)} → ${formatStat(comparison.post.mean)} ${unit}; median ${formatStat(comparison.baseline.median)} → ${formatStat(comparison.post.median)} ${unit}.`,
    comparison.secondary
      ? `${comparison.secondary.label}: ${formatStat(comparison.secondary.baselineMean)} → ${formatStat(comparison.secondary.postMean)}.`
      : "",
    `Absolute change ${formatStat(comparison.absoluteChange)} ${unit}; percentage change ${formatPercent(comparison.percentChange)}.`,
    comparison.sampleNote,
  ]
    .filter(Boolean)
    .join(" ");
};

export const fallbackReflectionQuestions = (comparison: CycleComparison): string[] => {
  const questions = [
    "What does the Cycle 1 versus Cycle 2 change mean for patients or for your own workload, in practical terms?",
    "Which parts of the change were easy to keep doing on a busy day, and which parts slipped?",
    "What would you measure next if you ran a further PDSA cycle?",
  ];
  if (comparison.baseline.n < 10 || comparison.post.n < 10) {
    questions.unshift(
      "Your sample is small. How confident are you that the change you saw would still appear if you logged more cases?"
    );
  } else {
    questions.unshift(
      "Did you meet the aim you set at the start, and what in the data supports that judgement?"
    );
  }
  return questions.slice(0, 4);
};

export const fallbackPolishWording = (userText: string): string => userText.trim();
