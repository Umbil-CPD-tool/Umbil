/** Teaching-feedback reflections stay outside the free monthly learning-log cap. */
export const isTeachingFeedbackCpd = (entry: {
  question?: string | null;
  tags?: unknown;
}): boolean => {
  const tags = Array.isArray(entry.tags) ? entry.tags : [];
  const hasTag = tags.some((tag) => tag === "Teaching Feedback");
  const question = String(entry.question ?? "");
  return hasTag && question.startsWith("Teaching Feedback Review");
};
