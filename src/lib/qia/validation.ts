import { z } from "zod";
import {
  QIA_CYCLES,
  QIA_METRIC_TYPES,
  QIA_STATUSES,
  QIA_TEMPLATE_KEYS,
} from "./types";

export const MAX_QIA_TITLE = 160;
export const MAX_QIA_TEXT = 4000;
export const MAX_QIA_NOTE = 500;
export const MAX_QIA_CATEGORY = 80;
export const MAX_QIA_ROLE = 80;
export const MAX_QIA_SAMPLE = 200;
export const MAX_QIA_PAYLOAD_BYTES = 20_000;

const clipped = (max: number) => z.string().trim().max(max);

export const metricConfigSchema = z.object({
  type: z.enum(QIA_METRIC_TYPES),
  primaryLabel: clipped(80).min(1),
  unit: clipped(40).min(1),
  secondaryLabel: clipped(80).optional(),
  categoryLabel: clipped(80).optional(),
  categoryQuickChips: z.array(clipped(40).min(1)).max(8).optional(),
  suggestedIntervention: clipped(400).optional(),
  lowerIsBetter: z.boolean(),
  measurableOutcomes: clipped(MAX_QIA_TEXT).optional(),
  dataCollectionSchema: clipped(MAX_QIA_TEXT).optional(),
  aiAssisted: z.boolean().optional(),
  teamSharing: clipped(MAX_QIA_TEXT).optional(),
  practiceMaintained: clipped(MAX_QIA_TEXT).optional(),
});

export const interventionSchema = z.object({
  changeIntroduced: clipped(MAX_QIA_TEXT),
  implementedOn: z
    .string()
    .trim()
    .max(10)
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), {
      message: "Use a calendar date in YYYY-MM-DD form.",
    }),
  peopleAndResources: clipped(MAX_QIA_TEXT),
  earlyBarriers: clipped(MAX_QIA_TEXT),
});

export const reflectionSchema = z.object({
  dataShowed: clipped(MAX_QIA_TEXT),
  workedAndChallenges: clipped(MAX_QIA_TEXT),
  sustainAndNext: clipped(MAX_QIA_TEXT),
});

export const createProjectSchema = z.object({
  title: clipped(MAX_QIA_TITLE).min(1),
  template_key: z.enum(QIA_TEMPLATE_KEYS),
  role_label: clipped(MAX_QIA_ROLE).optional().nullable(),
  problem: clipped(MAX_QIA_TEXT).optional().nullable(),
  smart_aim: clipped(MAX_QIA_TEXT).optional().nullable(),
  metric_config: metricConfigSchema,
  target_sample_size: z.number().int().min(1).max(MAX_QIA_SAMPLE),
});

export const updateProjectSchema = z.object({
  title: clipped(MAX_QIA_TITLE).min(1).optional(),
  status: z.enum(QIA_STATUSES).optional(),
  role_label: clipped(MAX_QIA_ROLE).optional().nullable(),
  problem: clipped(MAX_QIA_TEXT).optional().nullable(),
  smart_aim: clipped(MAX_QIA_TEXT).optional().nullable(),
  metric_config: metricConfigSchema.optional(),
  target_sample_size: z.number().int().min(1).max(MAX_QIA_SAMPLE).optional(),
  intervention_details: interventionSchema.optional(),
  reflection: reflectionSchema.optional(),
  current_step: z.number().int().min(1).max(7).optional(),
});

export const entrySchema = z
  .object({
    cycle: z.enum(QIA_CYCLES),
    case_number: z.number().int().min(1).max(500),
    value_numeric: z.number().finite().min(0).max(100_000),
    secondary_value: z.number().finite().min(0).max(100_000).nullable().optional(),
    category_label: clipped(MAX_QIA_CATEGORY).nullable().optional(),
    note: clipped(MAX_QIA_NOTE).nullable().optional(),
    metric_type: z.enum(QIA_METRIC_TYPES).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.metric_type === "score") {
      if (value.value_numeric < 1 || value.value_numeric > 5) {
        ctx.addIssue({
          code: "custom",
          message: "Score metrics must be between 1 and 5.",
          path: ["value_numeric"],
        });
      }
    }
    if (value.metric_type === "compliance") {
      if (value.value_numeric !== 0 && value.value_numeric !== 1) {
        ctx.addIssue({
          code: "custom",
          message: "Compliance metrics must be 0 (No) or 1 (Yes).",
          path: ["value_numeric"],
        });
      }
    }
    if (value.secondary_value != null && value.secondary_value > 5) {
      ctx.addIssue({
        code: "custom",
        message: "Secondary scores must be between 0 and 5.",
        path: ["secondary_value"],
      });
    }
  });

export const coachRequestSchema = z.object({
  mode: z.enum([
    "draft_plan",
    "refine_aim",
    "data_summary",
    "reflection_questions",
    "polish_wording",
  ]),
  projectId: z.string().uuid().optional(),
  problem: clipped(MAX_QIA_TEXT).optional(),
  title: clipped(MAX_QIA_TITLE).optional(),
  smartAim: clipped(MAX_QIA_TEXT).optional(),
  roleLabel: clipped(MAX_QIA_ROLE).optional(),
  metricType: z.enum(QIA_METRIC_TYPES).optional(),
  userText: clipped(MAX_QIA_TEXT).optional(),
  comparison: z
    .object({
      baselineN: z.number().int().min(0),
      postN: z.number().int().min(0),
      baselineMean: z.number().finite().nullable(),
      postMean: z.number().finite().nullable(),
      percentChange: z.number().finite().nullable(),
      unit: clipped(40).optional(),
    })
    .optional(),
});

export const consentRequestSchema = z.object({
  projectId: z.string().uuid(),
  share: z.boolean(),
});

export const payloadExceedsLimit = (value: unknown): boolean =>
  new TextEncoder().encode(JSON.stringify(value ?? null)).length > MAX_QIA_PAYLOAD_BYTES;

export const parseOrError = <T>(
  schema: z.ZodType<T>,
  value: unknown
): { data: T; error: null } | { data: null; error: string } => {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { data: parsed.data, error: null };
  const first = parsed.error.issues[0];
  return { data: null, error: first?.message || "Invalid request." };
};
