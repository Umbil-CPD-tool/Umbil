export type TeachingFeedbackDomain =
  | 'Domain 1: Knowledge, Skills and Performance'
  | 'Domain 2: Safety and Quality'
  | 'Domain 3: Communication, Partnership and Teamwork'
  | 'Domain 4: Maintaining Trust';

export type TeachingFeedbackQuestion = {
  id: string;
  text: string;
  domain: TeachingFeedbackDomain;
  type: 'likert' | 'text';
  isOptional?: boolean;
};

export const TEACHING_FEEDBACK_INTRO = {
  title: 'Teaching Feedback',
  body: 'Thank you for taking a few minutes to comment on this teaching session. Your answers are anonymous and will help the educator reflect on their teaching. Please do not include names or other identifying details.',
};

export const TEACHING_FEEDBACK_SCALE = [
  { value: 5, label: 'Strongly agree' },
  { value: 4, label: 'Agree' },
  { value: 3, label: 'Neither agree nor disagree' },
  { value: 2, label: 'Disagree' },
  { value: 1, label: 'Strongly disagree' },
  { value: 0, label: 'Not applicable' },
];

export const TEACHING_FEEDBACK_ACTIVITY_TYPES = [
  'Lecture',
  'Tutorial',
  'Small group teaching',
  'Bedside teaching',
  'Clinical skills session',
  'Simulation',
  'Workshop',
  'Seminar',
  'Other',
] as const;

export const TEACHING_FEEDBACK_QUESTIONS: TeachingFeedbackQuestion[] = [
  {
    id: 'q1',
    text: 'The educator demonstrated appropriate knowledge of the subject.',
    domain: 'Domain 1: Knowledge, Skills and Performance',
    type: 'likert',
  },
  {
    id: 'q2',
    text: 'The educator explained concepts clearly and effectively.',
    domain: 'Domain 3: Communication, Partnership and Teamwork',
    type: 'likert',
  },
  {
    id: 'q3',
    text: 'The educator provided well-structured teaching.',
    domain: 'Domain 1: Knowledge, Skills and Performance',
    type: 'likert',
  },
  {
    id: 'q4',
    text: 'The educator adapted teaching to my level of knowledge and experience.',
    domain: 'Domain 1: Knowledge, Skills and Performance',
    type: 'likert',
  },
  {
    id: 'q5',
    text: 'The educator encouraged questions and active participation.',
    domain: 'Domain 3: Communication, Partnership and Teamwork',
    type: 'likert',
  },
  {
    id: 'q6',
    text: 'The educator created a supportive and inclusive learning environment.',
    domain: 'Domain 4: Maintaining Trust',
    type: 'likert',
  },
  {
    id: 'q7',
    text: 'The educator treated learners with respect and professionalism.',
    domain: 'Domain 4: Maintaining Trust',
    type: 'likert',
  },
  {
    id: 'q8',
    text: 'The educator provided constructive feedback where appropriate.',
    domain: 'Domain 3: Communication, Partnership and Teamwork',
    type: 'likert',
  },
  {
    id: 'q9',
    text: 'The educator promoted safe and evidence-based practice.',
    domain: 'Domain 2: Safety and Quality',
    type: 'likert',
  },
  {
    id: 'q10',
    text: 'The educator helped me develop my knowledge, skills or confidence.',
    domain: 'Domain 1: Knowledge, Skills and Performance',
    type: 'likert',
  },
];

export const TEACHING_FEEDBACK_FREE_TEXT = [
  { id: 'effective', text: 'What aspects of the teaching were particularly effective?' },
  { id: 'improve', text: 'How could the teaching be improved?' },
  { id: 'learned', text: 'What have you learned that you could apply in future practice?' },
  { id: 'additional', text: 'Any additional comments?' },
] as const;

export const TEACHING_FEEDBACK_LIKERT_IDS = TEACHING_FEEDBACK_QUESTIONS.map((question) => question.id);

export const TEACHING_FEEDBACK_FOOTER_TEXT =
  'This anonymised teaching feedback was collected using a structured questionnaire aligned with GMC Good Medical Practice and supports reflection on educational activity.';

export const isTeachingFeedbackActivityType = (value: unknown): value is (typeof TEACHING_FEEDBACK_ACTIVITY_TYPES)[number] =>
  typeof value === 'string' && (TEACHING_FEEDBACK_ACTIVITY_TYPES as readonly string[]).includes(value);

export const TEACHING_CUSTOM_QUESTION_LIMIT = 2;
export const MAX_TEACHING_CUSTOM_QUESTION_CHARS = 200;

export const normalizeCustomQuestions = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, TEACHING_CUSTOM_QUESTION_LIMIT)
    .map((item) => item.slice(0, MAX_TEACHING_CUSTOM_QUESTION_CHARS));
};

const OPTIONAL_IDS = new Set<string>(TEACHING_FEEDBACK_FREE_TEXT.map((question) => question.id));

/** Keeps only the standard optional prompts an educator has chosen to include. */
export const normalizeOptionalQuestionIds = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  value.forEach((item) => {
    if (typeof item !== 'string' || !OPTIONAL_IDS.has(item) || seen.has(item)) return;
    seen.add(item);
    ids.push(item);
  });
  return ids;
};
