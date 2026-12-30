import type { CycleComparison } from "./stats";
import { formatPercent, formatStat } from "./stats";

export type QiaCoachMode =
  | "draft_plan"
  | "refine_aim"
  | "data_summary"
  | "reflection_questions"
  | "polish_wording";

export type DraftPlanFallback = {
  smartAim: string;
  measurableOutcomes: string;
  dataCollectionSchema: string;
};

export const fallbackDraftPlan = (problem: string): DraftPlanFallback => {
  const trimmed = problem.trim() || "the local process you described";
  return {
    smartAim: `Improve the reliability of ${trimmed} over the next 4 weeks, measuring a clearly defined numeric outcome on at least 10 consecutive cases before the change and 10 consecutive cases after it.`,
    measurableOutcomes:
      "Primary: a single numeric measure collected the same way in Cycle 1 and Cycle 2 (time in minutes, yes/no compliance, a 1-5 score, or a count). Optional secondary: a 1-5 completeness or confidence score.",
    dataCollectionSchema:
      "Log one anonymised row per case: case number, primary measure, optional secondary score, optional category, brief note with no patient identifiers.",
  };
};

export const fallbackRefineAim = (smartAim: string): string => {
  const current = smartAim.trim() || "your current aim";
  return `The aim "${current}" needs a named measure, a target, a sample, and a time frame. Example: reduce median time per case by 20% within 4 weeks, using 10 baseline cases and 10 post-intervention cases, logged with the same definition each time.`;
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
