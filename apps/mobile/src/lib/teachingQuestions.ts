export const TEACHING_ACTIVITY_TYPES = [
  "Lecture",
  "Tutorial",
  "Small group teaching",
  "Bedside teaching",
  "Clinical skills session",
  "Simulation",
  "Workshop",
  "Seminar",
  "Other",
] as const;

export const TEACHING_QUESTIONS = [
  { id: "q1", text: "The educator demonstrated appropriate knowledge of the subject.", domain: "Domain 1: Knowledge, Skills and Performance" },
  { id: "q2", text: "The educator explained concepts clearly and effectively.", domain: "Domain 3: Communication, Partnership and Teamwork" },
  { id: "q3", text: "The educator provided well-structured teaching.", domain: "Domain 1: Knowledge, Skills and Performance" },
  { id: "q4", text: "The educator adapted teaching to my level of knowledge and experience.", domain: "Domain 1: Knowledge, Skills and Performance" },
  { id: "q5", text: "The educator encouraged questions and active participation.", domain: "Domain 3: Communication, Partnership and Teamwork" },
  { id: "q6", text: "The educator created a supportive and inclusive learning environment.", domain: "Domain 4: Maintaining Trust" },
  { id: "q7", text: "The educator treated learners with respect and professionalism.", domain: "Domain 4: Maintaining Trust" },
  { id: "q8", text: "The educator provided constructive feedback where appropriate.", domain: "Domain 3: Communication, Partnership and Teamwork" },
  { id: "q9", text: "The educator promoted safe and evidence-based practice.", domain: "Domain 2: Safety and Quality" },
  { id: "q10", text: "The educator helped me develop my knowledge, skills or confidence.", domain: "Domain 1: Knowledge, Skills and Performance" },
] as const;

export const TEACHING_OPTIONAL = [
  { id: "effective", text: "What aspects of the teaching were particularly effective?" },
  { id: "improve", text: "How could the teaching be improved?" },
  { id: "learned", text: "What have you learned that you could apply in future practice?" },
  { id: "additional", text: "Any additional comments?" },
] as const;

export const normalizeOptionalQuestionIds = (value: unknown): string[] => {
  const allowed = new Set<string>(TEACHING_OPTIONAL.map((question) => question.id));
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && allowed.has(item));
};
