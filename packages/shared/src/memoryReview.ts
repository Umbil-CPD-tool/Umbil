import { redactClinicalIdentifiers } from "./conversationNotes";

const REVIEW_SKIP =
  /^(thanks|thank you|ok|okay|hi|hello|hey|yes|no|cheers|ta|cool|great|nice|bye)[.!]?$/i;

const PATIENT_SENTENCE =
  /\b(patient|pt)\b|\b(e\s?gfr|hba1c|crp|creatinine)\b|\b\d{1,3}\s?(?:mg|mcg|micrograms?|units)\b|\b\d{1,3}\s?[- ]?(?:year|yr)s?\s?old\b|\b\d{1,3}\s?[mf]\b/i;

const CLINICIAN_PREFERENCE = /\b(prefers|preference|user is|user works|user writes|revising|sign off|answers|letters|handover|handout)\b/i;

/**
 * Thanks and one-word replies are not worth a memory read. Everything else,
 * including an ordinary clinical question, is reviewed after the answer.
 */
export const shouldReviewMemory = (message: string): boolean => {
  const text = message.replace(/\s+/g, " ").trim();
  if (text.length < 8) return false;
  return !REVIEW_SKIP.test(text);
};

const clip = (value: string, max: number): string => {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
};

export type MemoryReviewInput = {
  currentMemory: string | null;
  userMessage: string;
  previousKind?: string | null;
  previousExcerpt?: string | null;
};

/** Redacts identifiers before the memory model sees the turn. */
export const prepareMemoryReview = (input: MemoryReviewInput): string => {
  const message = clip(redactClinicalIdentifiers(input.userMessage), 4000);
  const excerpt = input.previousExcerpt
    ? clip(redactClinicalIdentifiers(input.previousExcerpt), 700)
    : "";
  const kind = input.previousKind?.trim() || "none";
  return [
    `CURRENT MEMORY:\n${input.currentMemory?.trim() || "None"}`,
    `PREVIOUS DRAFT:\nKind: ${kind}\nExcerpt: ${excerpt || "None"}`,
    `NEW USER MESSAGE:\n"${message}"`,
  ].join("\n\n");
};

/**
 * Drops a sentence the model copied from the patient, and keeps a sentence
 * about the clinician. Identifiers are redacted either way.
 */
export const stripPatientMemory = (memory: string): string => {
  const cleaned = redactClinicalIdentifiers(memory);
  const kept = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .filter((sentence) => {
      if (!PATIENT_SENTENCE.test(sentence)) return true;
      return CLINICIAN_PREFERENCE.test(sentence);
    });
  return kept.join(" ").replace(/\s+/g, " ").trim();
};
