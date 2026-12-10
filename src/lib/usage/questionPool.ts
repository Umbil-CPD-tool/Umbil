import {
  CPD_USAGE_FEATURE,
  FREE_CPD_LIMIT,
  FREE_QUESTION_LIMIT,
  FREE_TOOL_LIMIT,
  QUESTION_USAGE_FEATURES,
  TOOL_USAGE_FEATURE,
  remainingOf,
  summedMonthlyUsage,
  type UsageCountRow,
} from "@umbil/shared";

export type AllowanceBucket = { used: number; limit: number; remaining: number };

export const bucketsFromRows = (rows: readonly UsageCountRow[], now = new Date()) => {
  const questionsUsed = summedMonthlyUsage(rows, QUESTION_USAGE_FEATURES, now);
  const toolsUsed = summedMonthlyUsage(rows, [TOOL_USAGE_FEATURE], now);
  const cpdUsed = summedMonthlyUsage(rows, [CPD_USAGE_FEATURE], now);
  return {
    questions: {
      used: questionsUsed,
      limit: questionsUsed,
      // Older app builds block when remaining is 0. Keep a spare so they do not
      // stop a signed-in person. Current clients hide the question hint entirely.
      remaining: Math.max(1, remainingOf(questionsUsed, FREE_QUESTION_LIMIT)),
    },
    tools: {
      used: toolsUsed,
      limit: FREE_TOOL_LIMIT,
      remaining: remainingOf(toolsUsed, FREE_TOOL_LIMIT),
    },
    cpd: {
      used: cpdUsed,
      limit: FREE_CPD_LIMIT,
      remaining: remainingOf(cpdUsed, FREE_CPD_LIMIT),
    },
  };
};
