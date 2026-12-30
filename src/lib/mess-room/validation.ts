import { z } from "zod";
import {
  MESS_CHANNEL_IDS,
  MESS_COLLAB_TYPE_IDS,
  MESS_POST_TYPE_IDS,
  MESS_REPORT_REASONS,
} from "./constants";
import { normalizeMessHandle } from "./handle";

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const trimmed = val.trim();
      return trimmed ? trimmed : null;
    })
    .refine((val) => val === null || val.length <= max, {
      message: `Must be ${max} characters or fewer.`,
    });

export const safeExternalUrl = (
  raw: string | null | undefined,
  requireHttps = false
): string | null => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const allowed = requireHttps
      ? parsed.protocol === "https:"
      : parsed.protocol === "https:" || parsed.protocol === "http:";
    if (!allowed || !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
};

const optionalSafeUrl = (max: number, requireHttps = false) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const trimmed = val.trim();
      return trimmed ? trimmed : null;
    })
    .refine((val) => val === null || val.length <= max, {
      message: `URL must be ${max} characters or fewer.`,
    })
    .refine((val) => val === null || safeExternalUrl(val, requireHttps) !== null, {
      message: requireHttps
        ? "Please enter a valid https:// URL."
        : "Please enter a valid http:// or https:// URL.",
    })
    .transform((val) => (val ? safeExternalUrl(val, requireHttps) : null));

const stringListSchema = (maxItems: number, maxItemLen: number) =>
  z
    .array(z.string())
    .optional()
    .default([])
    .transform((items) => {
      const seen = new Set<string>();
      const cleaned: string[] = [];
      for (const raw of items) {
        const trimmed = raw.trim().slice(0, maxItemLen);
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        cleaned.push(trimmed);
        if (cleaned.length >= maxItems) break;
      }
      return cleaned;
    });

export const messProfileUpsertSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(80, "Display name must be 80 characters or fewer."),
  handle: z
    .string()
    .optional()
    .transform((val) => (val ? normalizeMessHandle(val) : undefined))
    .refine(
      (val) => val === undefined || /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(val),
      { message: "Handle must be 3–40 lowercase letters, numbers, or hyphens." }
    ),
  grade: optionalTrimmedString(80),
  specialty: optionalTrimmedString(80),
  workplace_setting: optionalTrimmedString(80),
  nation: optionalTrimmedString(40),
  institution: optionalTrimmedString(120),
  bio: optionalTrimmedString(320),
  interests: stringListSchema(8, 36),
  open_to_collaborate: z.boolean().optional().default(false),
  collaboration_areas: stringListSchema(6, 40),
  orcid_url: optionalSafeUrl(255, true),
  scholar_url: optionalSafeUrl(255, true),
  avatar_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Invalid avatar colour.")
    .optional(),
  avatar_url: optionalSafeUrl(500, true).optional(),
  accept_charter: z.boolean().optional(),
});

export const messPostCreateSchema = z.object({
  post_type: z.enum(MESS_POST_TYPE_IDS).default("discussion"),
  channel: z.enum(MESS_CHANNEL_IDS).default("general-practice"),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(180, "Title must be 180 characters or fewer."),
  body: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters.")
    .max(6000, "Post body must be 6,000 characters or fewer."),
  paper_url: optionalSafeUrl(500, false),
  paper_title: optionalTrimmedString(240),
  paper_journal: optionalTrimmedString(140),
  paper_year: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null;
      const num = typeof val === "number" ? val : Number(val);
      return Number.isInteger(num) ? num : NaN;
    })
    .refine((val) => val === null || (!Number.isNaN(val) && val >= 1900 && val <= 2100), {
      message: "Publication year must be between 1900 and 2100.",
    }),
  paper_takeaway: optionalTrimmedString(600),
  collab_type: z
    .enum(MESS_COLLAB_TYPE_IDS)
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  collab_commitment: optionalTrimmedString(120),
  poll_options: z
    .array(z.string())
    .optional()
    .nullable()
    .transform((items) => {
      if (!items || items.length === 0) return null;
      const cleaned = items
        .map((s) => s.trim().slice(0, 100))
        .filter(Boolean);
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine((val) => val === null || (val.length >= 2 && val.length <= 4), {
      message: "Polls must have between 2 and 4 options.",
    }),
  tags: stringListSchema(6, 30),
});

export const messPollVoteSchema = z.object({
  post_id: z.string().uuid(),
  option_index: z.number().int().min(0).max(3),
});

export const messPostUpdateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(180, "Title must be 180 characters or fewer.")
    .optional(),
  body: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters.")
    .max(6000, "Post body must be 6,000 characters or fewer.")
    .optional(),
  collab_status: z.enum(["open", "filled"]).optional(),
  is_pinned: z.boolean().optional(),
  is_hidden: z.boolean().optional(),
});

export const messCommentCreateSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Reply cannot be empty.")
    .max(3000, "Reply must be 3,000 characters or fewer."),
  parent_comment_id: z.string().uuid().optional().nullable().transform((v) => v ?? null),
});

export const messReactionToggleSchema = z.object({
  target_type: z.enum(["post", "comment"]),
  target_id: z.string().uuid(),
  kind: z.enum(["helpful", "bookmark"]),
});

export const messConnectionCreateSchema = z.object({
  recipient_id: z.string().uuid(),
  note: optionalTrimmedString(280),
});

export const messConnectionRespondSchema = z.object({
  action: z.enum(["accept", "decline"]),
});

export const messMessageCreateSchema = z.object({
  connection_id: z.string().uuid(),
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(2000, "Message must be 2,000 characters or fewer."),
});

const REPORT_REASON_IDS = MESS_REPORT_REASONS.map((r) => r.id) as [
  (typeof MESS_REPORT_REASONS)[number]["id"],
  ...(typeof MESS_REPORT_REASONS)[number]["id"][],
];

export const messReportCreateSchema = z.object({
  target_type: z.enum(["post", "comment", "profile"]),
  target_id: z.string().uuid(),
  reason: z.enum(REPORT_REASON_IDS),
  details: optionalTrimmedString(1000),
});

/**
 * Clinical governance PII heuristic tailored for a doctors' community:
 * flags realistic patient identifiers (10-digit NHS/CHI numbers, DOB + date,
 * hospital/MRN numbers, email addresses) WITHOUT false-positiving on clinicians
 * discussing "the NHS" or general clinical systems.
 */
const MESS_PII_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: "10-digit NHS/CHI number",
    regex: /\b\d{3}[\s-]?\d{3}[\s-]?\d{4}\b/,
  },
  {
    label: "NHS/CHI/MRN identifier",
    regex: /\b(?:nhs|chi|mrn|hospital)\s*(?:no\.?|num(?:ber)?|#)\s*:?\s*[a-z0-9-]{4,}/i,
  },
  {
    label: "Date of birth",
    regex: /\b(?:dob|d\.o\.b\.?|date of birth)\s*:?\s*\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}/i,
  },
  {
    label: "Email address",
    regex: /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i,
  },
  {
    label: "UK postcode",
    regex: /\b[A-Z]{1,2}\d[A-Z\d]?\s+\d[A-Z]{2}\b/,
  },
];

export const detectPotentialPii = (...fields: Array<string | null | undefined>): string[] => {
  const combined = fields.filter(Boolean).join("\n");
  if (!combined.trim()) return [];
  const matches: string[] = [];
  for (const rule of MESS_PII_PATTERNS) {
    if (rule.regex.test(combined)) {
      matches.push(rule.label);
    }
  }
  return matches;
};

/**
 * Verifies real binary magic headers for JPEG, PNG, or WebP uploads so disguised
 * HTML/SVG or non-image payloads can never enter the mess-avatars bucket.
 */
export const detectAvatarImageFormat = (
  bytes: Uint8Array
): { ext: "jpg" | "png" | "webp"; mime: "image/jpeg" | "image/png" | "image/webp" } | null => {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
};
