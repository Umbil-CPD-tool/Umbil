import { supabaseService } from "@/lib/supabaseService";
import {
  summariseQiaImpact,
  type QiaImpactRow,
  type QiaImpactSummary,
} from "./qiaImpactSummary";

export type { QiaImpactRow, QiaImpactSummary };
export { summariseQiaImpact };

export const loadQiaImpactSummary = async (): Promise<QiaImpactSummary> => {
  const { data, error } = await supabaseService
    .from("qia_anonymised_impact")
    .select("template_key, pct_change, secondary_baseline_mean, secondary_post_mean");
  if (error) {
    console.error("Could not load QIA anonymised impact:", error.message);
    return summariseQiaImpact([]);
  }
  return summariseQiaImpact((data ?? []) as QiaImpactRow[]);
};
