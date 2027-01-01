import type {
  QiaEntry,
  QiaInterventionDetails,
  QiaReflection,
  QiaStatus,
} from "./types";
import { EMPTY_INTERVENTION, EMPTY_REFLECTION } from "./types";

const hasText = (value: string | undefined | null): boolean =>
  Boolean(value && value.trim());

export const interventionHasContent = (
  details: QiaInterventionDetails | null | undefined
): boolean => {
  const current = details ?? EMPTY_INTERVENTION;
  return (
    hasText(current.changeIntroduced) ||
    hasText(current.implementedOn) ||
    hasText(current.peopleAndResources)
  );
};

export const reflectionHasContent = (
  reflection: QiaReflection | null | undefined
): boolean => {
  const current = reflection ?? EMPTY_REFLECTION;
  return (
    hasText(current.dataShowed) &&
    hasText(current.workedAndChallenges) &&
    hasText(current.sustainAndNext)
  );
};

export const deriveQiaStatus = (input: {
  entries: QiaEntry[];
  intervention: QiaInterventionDetails | null | undefined;
  reflection: QiaReflection | null | undefined;
  markedComplete?: boolean;
}): QiaStatus => {
  const baselineCount = input.entries.filter((entry) => entry.cycle === "baseline").length;
  const postCount = input.entries.filter((entry) => entry.cycle === "post").length;

  if (
    (input.markedComplete && reflectionHasContent(input.reflection) && postCount > 0) ||
    (reflectionHasContent(input.reflection) && postCount > 0)
  ) {
    return "completed";
  }
  if (postCount > 0) return "remeasurement";
  if (interventionHasContent(input.intervention)) return "intervention";
  if (baselineCount > 0) return "baseline";
  return "planning";
};

export const parseMetricConfig = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return {
      type: "duration" as const,
      primaryLabel: "Time per case",
      unit: "minutes",
      lowerIsBetter: true,
    };
  }
  return value as {
    type: "duration" | "compliance" | "score" | "count";
    primaryLabel: string;
    unit: string;
    secondaryLabel?: string;
    categoryLabel?: string;
    lowerIsBetter: boolean;
  };
};
