import { TEACHING_OPTIONAL, TEACHING_QUESTIONS } from "./teachingQuestions";

export type TeachingAnalytics = {
  totalResponses: number;
  averageScore: number;
  topArea: string;
  questionScores: { id: string; name: string; score: string }[];
  domainScores: { id: string; name: string; score: number | string }[];
  comments: { id: string; title: string; items: string[] }[];
  customFeedback: { question: string; answers: string[] }[];
};

const scored = (value: unknown): number | null => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return numeric;
};

export const calculateTeachingAnalytics = (
  responses: { answers?: Record<string, unknown> | null }[],
  customQuestions: string[] = []
): TeachingAnalytics => {
  const buckets = Object.fromEntries(TEACHING_QUESTIONS.map((question) => [question.id, { sum: 0, count: 0 }]));
  const domains = Object.fromEntries(
    Array.from(new Set(TEACHING_QUESTIONS.map((question) => question.domain))).map((domain) => [domain, { sum: 0, count: 0 }])
  );
  let total = 0;
  let count = 0;
  const comments = Object.fromEntries(TEACHING_OPTIONAL.map((question) => [question.id, [] as string[]]));
  const customFeedback = customQuestions.filter((question) => question.trim()).map((question) => ({ question, answers: [] as string[] }));

  responses.forEach((response) => {
    const answers = response.answers ?? {};
    TEACHING_QUESTIONS.forEach((question) => {
      const value = scored(answers[question.id]);
      if (value === null) return;
      buckets[question.id].sum += value;
      buckets[question.id].count += 1;
      domains[question.domain].sum += value;
      domains[question.domain].count += 1;
      total += value;
      count += 1;
    });
    TEACHING_OPTIONAL.forEach((question) => {
      const text = answers[question.id];
      if (typeof text === "string" && text.trim()) comments[question.id].push(text.trim());
    });
    customFeedback.forEach((entry, index) => {
      const text = answers[`custom_${index}`];
      if (typeof text === "string" && text.trim()) entry.answers.push(text.trim());
    });
  });

  const questionScores = TEACHING_QUESTIONS.map((question) => ({
    id: question.id,
    name: question.text,
    score: buckets[question.id].count > 0 ? (buckets[question.id].sum / buckets[question.id].count).toFixed(2) : "—",
  }));
  const ranked = questionScores.filter((row) => row.score !== "—");

  return {
    totalResponses: responses.length,
    averageScore: count > 0 ? parseFloat((total / count).toFixed(2)) : 0,
    topArea: ranked.length > 0 ? ranked.reduce((best, row) => (Number(row.score) > Number(best.score) ? row : best)).name : "Pending Data",
    questionScores,
    domainScores: Object.entries(domains).map(([name, data]) => ({
      id: name,
      name,
      score: data.count > 0 ? parseFloat((data.sum / data.count).toFixed(2)) : "Insufficient Data",
    })),
    comments: TEACHING_OPTIONAL.map((question) => ({
      id: question.id,
      title: question.text,
      items: comments[question.id],
    })).filter((group) => group.items.length > 0),
    customFeedback: customFeedback.filter((entry) => entry.answers.length > 0),
  };
};
