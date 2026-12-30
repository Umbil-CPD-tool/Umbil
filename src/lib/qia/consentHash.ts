import { createHmac } from "crypto";

const consentPepper = (): string => {
  const pepper = process.env.QIA_CONSENT_PEPPER || process.env.SUPABASE_SERVICE_KEY;
  if (!pepper) {
    throw new Error("QIA consent hashing is not configured.");
  }
  return pepper;
};

export const qiaImpactSourceHash = (userId: string, projectId: string): string =>
  createHmac("sha256", consentPepper()).update(`${userId}:${projectId}`).digest("hex");
