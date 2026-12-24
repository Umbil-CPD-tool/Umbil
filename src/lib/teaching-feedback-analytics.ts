import {
  TEACHING_FEEDBACK_FREE_TEXT,
  TEACHING_FEEDBACK_QUESTIONS,
} from './teaching-feedback-questions';

export type TeachingFeedbackFormRecord = {
  id: string;
  title: string;
  activity_date?: string | null;
  activity_type?: string | null;
  status?: string | null;
  created_at?: string | null;
  clinician_reflection?: string | null;
};

export type TeachingFeedbackResponseRecord = {
  answers?: Record<string, unknown> | null;
  created_at?: string | null;
};

export type TeachingFeedbackAnalyticsResult = {
  stats: {
    totalResponses: number;
    averageScore: number;
    topArea: string;
    lowestArea: string;
    resultsReady: boolean;
  };
  questionBreakdown: Array<{
    id: string;
    name: string;
    score: number | string;
    count: number;
  }>;
  breakdown: Array<{
    id: string;
    name: string;
    score: number | string;
    count: number;
  }>;
  textFeedback: Array<{
    effective: string;
    improve: string;
    learned: string;
    additional: string;
  }>;
  customFeedback: Array<{
    question: string;
    answers: string[];
  }>;
};

const scoredValue = (value: unknown): number | null => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return numeric;
};

const trimmedText = (value: unknown): string =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : '';

const averageOrPending = (sum: number, count: number): number | string =>
  count > 0 ? parseFloat((sum / count).toFixed(2)) : 'Insufficient Data';

export function calculateTeachingFeedbackAnalytics(
  form: TeachingFeedbackFormRecord & { custom_questions?: string[] | null },
  responses: TeachingFeedbackResponseRecord[]
): TeachingFeedbackAnalyticsResult {
  const totalResponses = responses.length;
  const resultsReady = totalResponses > 0;

  const questionScores: Record<string, { sum: number; count: number }> = {};
  TEACHING_FEEDBACK_QUESTIONS.forEach((question) => {
    questionScores[question.id] = { sum: 0, count: 0 };
  });

  const domainScores: Record<string, { sum: number; count: number }> = {};
  Array.from(new Set(TEACHING_FEEDBACK_QUESTIONS.map((question) => question.domain))).forEach((domain) => {
    domainScores[domain] = { sum: 0, count: 0 };
  });

  let totalScoreSum = 0;
  let totalScoreCount = 0;
  const rawTextFeedback: TeachingFeedbackAnalyticsResult['textFeedback'] = [];
  const customQuestions = Array.isArray(form.custom_questions) ? form.custom_questions.filter((question) => question.trim()) : [];
  const customFeedbackMap = customQuestions.map((question) => ({ question, answers: [] as string[] }));

  responses.forEach((response) => {
    const answers = response.answers ?? {};
    const comments = {
      effective: trimmedText(answers.effective),
      improve: trimmedText(answers.improve),
      learned: trimmedText(answers.learned),
      additional: trimmedText(answers.additional),
    };

    if (comments.effective || comments.improve || comments.learned || comments.additional) {
      rawTextFeedback.push(comments);
    }

    customFeedbackMap.forEach((entry, index) => {
      const text = trimmedText(answers[`custom_${index}`]);
      if (text) entry.answers.push(text);
    });

    TEACHING_FEEDBACK_QUESTIONS.forEach((question) => {
      const value = scoredValue(answers[question.id]);
      if (value === null) return;
      questionScores[question.id].sum += value;
      questionScores[question.id].count += 1;
      domainScores[question.domain].sum += value;
      domainScores[question.domain].count += 1;
      totalScoreSum += value;
      totalScoreCount += 1;
    });
  });

  const questionBreakdown = TEACHING_FEEDBACK_QUESTIONS.map((question) => ({
    id: question.id,
    name: question.text,
    score: averageOrPending(questionScores[question.id].sum, questionScores[question.id].count),
    count: questionScores[question.id].count,
  }));

  const breakdown = Object.entries(domainScores)
    .map(([name, data]) => ({
      id: name,
      name,
      score: averageOrPending(data.sum, data.count),
      count: data.count,
    }))
    .sort((a, b) => {
      if (typeof a.score === 'string') return 1;
      if (typeof b.score === 'string') return -1;
      return b.score - a.score;
    });

  const averageScore = totalScoreCount > 0 ? parseFloat((totalScoreSum / totalScoreCount).toFixed(2)) : 0;
  const rankedQuestions = questionBreakdown.filter((row) => typeof row.score === 'number');

  return {
    stats: {
      totalResponses,
      averageScore,
      topArea: rankedQuestions.length > 0 ? rankedQuestions.reduce((best, row) => (Number(row.score) > Number(best.score) ? row : best)).name : 'Pending Data',
      lowestArea: rankedQuestions.length > 0 ? rankedQuestions.reduce((worst, row) => (Number(row.score) < Number(worst.score) ? row : worst)).name : 'Pending Data',
      resultsReady,
    },
    questionBreakdown,
    breakdown,
    textFeedback: resultsReady ? [...rawTextFeedback].sort(() => Math.random() - 0.5) : [],
    customFeedback: resultsReady ? customFeedbackMap.filter((entry) => entry.answers.length > 0) : [],
  };
}

export const teachingFeedbackCommentItems = (
  analytics: TeachingFeedbackAnalyticsResult,
  key: (typeof TEACHING_FEEDBACK_FREE_TEXT)[number]['id']
): string[] => analytics.textFeedback.map((entry) => entry[key]).filter((item) => item.trim().length > 0);
