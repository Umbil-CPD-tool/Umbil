import {
  TEACHING_FEEDBACK_FREE_TEXT,
  TEACHING_FEEDBACK_LIKERT_IDS,
} from "./teaching-feedback-questions";
import { MAX_TEXT_ANSWER_CHARS, isValidAnswerMap } from "./feedbackLimits";

export const isValidTeachingFeedbackAnswers = (
  value: unknown,
  includedOptionalIds: readonly string[] = TEACHING_FEEDBACK_FREE_TEXT.map((question) => question.id),
  customQuestionCount = 0
): boolean => {
  if (!isValidAnswerMap(value)) return false;

  const customKeys = Array.from({ length: Math.max(0, Math.min(customQuestionCount, 2)) }, (_, index) => `custom_${index}`);
  const allowedKeys = new Set<string>([...TEACHING_FEEDBACK_LIKERT_IDS, ...includedOptionalIds, ...customKeys]);
  const answers = value as Record<string, unknown>;
  const keys = Object.keys(answers);
  if (keys.some((key) => !allowedKeys.has(key))) return false;

  const likertComplete = TEACHING_FEEDBACK_LIKERT_IDS.every((id) => {
    const score = answers[id];
    return typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 5;
  });
  if (!likertComplete) return false;

  const textKeys = [...TEACHING_FEEDBACK_FREE_TEXT.map((question) => question.id), ...customKeys];
  return textKeys.every((key) => {
    const text = answers[key];
    return text === undefined || (typeof text === "string" && text.length <= MAX_TEXT_ANSWER_CHARS);
  });
};
