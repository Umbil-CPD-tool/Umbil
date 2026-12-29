import { createHmac } from "crypto";

export const qiaImpactSourceHash = (userId: string, projectId: string): string => {
  const pepper = process.env.SUPABASE_SERVICE_KEY || "umbil-qia-impact";
  return createHmac("sha256", pepper).update(`${userId}:${projectId}`).digest("hex");
};
