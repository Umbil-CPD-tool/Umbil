import type { VerifiedBadge } from "./types";

const NHS_DOMAINS = [".nhs.net", ".nhs.uk", ".nhs.scot", ".wales.nhs.uk", ".hscni.net"];
const ACADEMIC_DOMAINS = [".ac.uk"];

const extractDomain = (email: string | null | undefined): string | null => {
  if (!email || typeof email !== "string") return null;
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return null;
  return trimmed.slice(atIndex + 1);
};

const matchesSuffix = (domain: string | null, suffixes: readonly string[]): boolean => {
  if (!domain) return false;
  return suffixes.some((suffix) => {
    const bare = suffix.slice(1);
    return domain === bare || domain.endsWith(suffix);
  });
};

/**
 * Derives a subtle clinical/academic trust badge from the user's verified Umbil
 * email or academic email without ever exposing the email address itself.
 */
export const resolveVerifiedBadge = (
  primaryEmail: string | null | undefined,
  academicEmail?: string | null | undefined
): VerifiedBadge => {
  const domains = [extractDomain(primaryEmail), extractDomain(academicEmail)];
  if (domains.some((d) => matchesSuffix(d, NHS_DOMAINS))) return "nhs";
  if (domains.some((d) => matchesSuffix(d, ACADEMIC_DOMAINS))) return "academic";
  return null;
};
