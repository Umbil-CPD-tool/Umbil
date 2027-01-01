import type { QiaMetricType } from "./types";

export const validateQiaEntryInput = (input: {
  value_numeric: number;
  secondary_value?: number | null;
  metric_type?: QiaMetricType;
}): string | null => {
  if (!Number.isFinite(input.value_numeric) || input.value_numeric < 0) {
    return "Enter a valid measure of 0 or more.";
  }
  if (input.metric_type === "score" && (input.value_numeric < 1 || input.value_numeric > 5)) {
    return "Scores must be between 1 and 5.";
  }
  if (
    input.metric_type === "compliance" &&
    input.value_numeric !== 0 &&
    input.value_numeric !== 1
  ) {
    return "Compliance must be Yes or No.";
  }
  if (
    input.secondary_value != null &&
    (!Number.isFinite(input.secondary_value) ||
      input.secondary_value < 0 ||
      input.secondary_value > 5)
  ) {
    return "Secondary scores must be between 0 and 5.";
  }
  return null;
};
