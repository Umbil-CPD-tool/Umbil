import { stripPatientMemory } from "./memoryReview";

const IDENTIFIER = /\b\d{3}[-\s]?\d{3}[-\s]?\d{4}\b|@/i;

/** Changes only when the saved notes change, so a deleted portrait is not rewritten from the same notes. */
export const portraitFingerprint = (bodies: string[]): string => {
  const text = bodies
    .map((body) => body.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .sort()
    .join("\n");
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(index)) | 0;
  }
  return `${text.length}:${hash}`;
};

/** Keeps a portrait about how they work, and drops patient detail or an empty reply. */
export const acceptPortrait = (raw: string): string => {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text || /^none[.!]?$/i.test(text)) return "";
  const cleaned = stripPatientMemory(text);
  if (cleaned.length < 20 || cleaned.length > 600) return "";
  if (IDENTIFIER.test(cleaned)) return "";
  return cleaned;
};
